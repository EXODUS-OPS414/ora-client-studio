// Server side of the project workflow: idempotent commands, the authoritative event history,
// notification deliveries kept apart from business state, the studio queues and the
// client-safe project view. A *.server.js module: never shipped to the browser.
//
// How a command runs (runCommand):
//   1. A ProjectEvent with the same command_id means the command already ran: finish anything a
//      failure left undone and return the stored result. A double tap or a network retry
//      therefore never repeats an operation.
//   2. Versioned commands must name the project version the caller saw; a stale screen gets
//      { ok: false, code: "stale" } instead of overwriting someone else's change.
//   3. checkCommand (workflow-model.js) applies the transition rules and required inputs.
//   4. The plan (project patch, record writes, notifications) is stored in the command's first
//      event before anything else is written, so a half-finished command can be completed
//      later from its own record (on retry, or the next time the project is opened).
//   5. Record writes are idempotent (a created record is looked up by command_id first).
//   6. The project patch bumps state_version and records last_command_id.
//   7. Notifications become NotificationDelivery records. A failed email never undoes or repeats
//      the business action; it is retried on its own from the stored payload.
// Base44 has no transactions, so a command that dies midway is completed by step 1 or by
// reconcileProject; nothing is rolled back.
import {
  COMMANDS,
  CLIENT_STAGES,
  QUEUES,
  checkCommand,
  clientStage,
  isClosed,
  nextRevision,
  productionGaps,
  quoteTotals,
  revisionAllowance,
  startsFrom,
  formatMoney,
  today,
  clientConfirmed,
} from "@/lib/workflow-model";
import { PAYMENT_METHODS, PAYMENT_TERMS, clientFinance, financeCache, financeSummary, isNetTerms, money, policyFrom, profitability } from "@/lib/finance-model";
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { loadSettings, resolveOrigin, emailFirstName, emailProjectTitle, nextProjectCode, sendAndLog } from "@/lib/studio-core.server";
import { composeActionRequest, composeClientUpdate } from "@/lib/client-message.server";
import { attemptDelivery, deliveryView, renderEmail } from "@/lib/notification-email.server";
import { buildCommunicationTimeline } from "@/lib/communication-timeline";
import { projectCalendarRecord, syncProjectDeadline } from "@/lib/calendar-deadline.server";
import { deadlineOf } from "@/lib/deadline";

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export async function rows(entity, query, sort, limit = 200) {
  const page = await entity.filter(query, { sort, limit });
  return Array.isArray(page) ? page : (page?.items ?? []);
}

const lower = (value) => String(value ?? "").trim().toLowerCase();
const nowIso = (now) => new Date(now ?? Date.now()).toISOString();
const addDays = (days, now) => new Date((now ?? Date.now()) + days * 86400000).toISOString();
const endOfToday = (now) => {
  const date = new Date(now ?? Date.now());
  date.setUTCHours(23, 59, 59, 999);
  return date.getTime();
};
const statusLabel = (status) => STATUS_LABEL[status] ?? String(status ?? "").replace(/_/g, " ");
const clip = (value, max = 2000) => String(value ?? "").trim().slice(0, max);

export class CommandError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function findProject(sr, { project_id, project_code }) {
  if (project_id) {
    try {
      return await sr.entities.Project.get(project_id);
    } catch {
      return null;
    }
  }
  if (project_code) {
    const matches = await rows(sr.entities.Project, { project_code }, undefined, 1);
    return matches[0] ?? null;
  }
  return null;
}

// A signed-in user owns a project when it carries their (verified) account email AND the owner of
// that mailbox confirmed the project: by submitting it while signed in, through a claim link sent
// to that address, or by the studio's recorded attestation. An address typed into a public form
// by anyone else never puts a project into that person's portal on its own.
// The signed-in address is the identity: a project submitted with it is theirs, whether or not a
// claim code was ever used. The portal confirms the link the first time they open it.
export const isOwner = (user, project) =>
  !!user?.email && lower(project?.client_email) === lower(user.email);

/* ------------------------------------------------------------------ */
/* Facts: the related records a rule or a view needs                  */
/* ------------------------------------------------------------------ */

export async function loadFacts(sr, project) {
  const project_id = project.id;
  const [quotes, approvals, rounds, consultations, files, payments, costs, supplierOrders, qcChecks, fulfillments, issues, actionRequests, phoneFollowUps, settings] = await Promise.all([
    rows(sr.entities.Quote, { project_id }, "-version", 50),
    rows(sr.entities.Approval, { project_id }, "-created_date", 100),
    rows(sr.entities.RevisionRound, { project_id }, "number", 50),
    rows(sr.entities.Consultation, { project_id }, "-created_date", 30),
    rows(sr.entities.ProjectFile, { project_id }, "-created_date", 100),
    rows(sr.entities.ProjectPayment, { project_id }, "-created_date", 200),
    rows(sr.entities.ProjectCost, { project_id }, "-created_date", 200),
    rows(sr.entities.SupplierOrder, { project_id }, "-created_date", 50),
    rows(sr.entities.QualityCheck, { project_id }, "-created_date", 20),
    rows(sr.entities.ProjectFulfillment, { project_id }, "-created_date", 5),
    rows(sr.entities.ProjectIssue, { project_id }, "-created_date", 50),
    rows(sr.entities.ClientActionRequest, { project_id }, "-created_date", 100),
    rows(sr.entities.PhoneFollowUp, { project_id }, "-occurred_at", 100),
    loadSettings(sr),
  ]);
  const acceptedQuote = quotes.find((q) => q.status === "accepted") ?? null;
  const sentQuote = quotes.find((q) => q.status === "sent") ?? null;
  const finance = financeSummary(project, { acceptedQuote, sentQuote, payments }, settings);
  const artworkApprovals = approvals.filter((a) => a.kind === "artwork" || a.kind === "revision");
  const latestArtworkApproval = artworkApprovals.find((a) => !["superseded", "cancelled"].includes(a.status)) ?? null;
  return {
    quotes,
    approvals,
    rounds,
    consultations,
    files,
    payments,
    costs,
    supplierOrders,
    qcChecks,
    fulfillment: fulfillments[0] ?? null,
    issues,
    actionRequests,
    phoneFollowUps,
    settings,
    finance,
    acceptedQuote,
    sentQuote,
    latestArtworkApproval,
    pendingArtwork: artworkApprovals.find((a) => a.status === "pending") ?? null,
    openRound: rounds.find((r) => ["requested", "in_progress"].includes(r.status)) ?? null,
    openConsultation: consultations.find((c) => ["required", "proposed", "scheduled"].includes(c.status)) ?? null,
  };
}

// Facts specific to one command's subject.
function subjectFacts(command, facts, input) {
  const out = { ...facts };
  if (input.quote_id) out.quote = facts.quotes.find((q) => q.id === input.quote_id) ?? null;
  if (input.approval_id) out.approval = facts.approvals.find((a) => a.id === input.approval_id) ?? null;
  if (input.consultation_id) out.consultation = facts.consultations.find((c) => c.id === input.consultation_id) ?? null;
  if (input.file_id) out.file = facts.files.find((f) => f.id === input.file_id) ?? null;
  if (input.action_id) out.action = facts.actionRequests.find((a) => a.id === input.action_id) ?? null;
  if (input.file_ids) {
    const wanted = new Set(input.file_ids);
    out.files = facts.files.filter((f) => wanted.has(f.id));
  }
  if (command === "propose_consultation" && !input.consultation_id) {
    out.consultation = facts.consultations.find((c) => ["required", "proposed"].includes(c.status)) ?? null;
    if (!out.consultation && facts.openConsultation) out.consultation = facts.openConsultation;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Plans: what each command writes                                     */
/* ------------------------------------------------------------------ */

// A plan is data: { patch, events, ops, notify }. ops are record writes:
//   { op: "create", entity, data, as?, key? }   // key: lookup query; default { command_id }
//   { op: "update", entity, id, data }          // "$name" values refer to records created earlier
// notify: { audience: "client" | "studio", kind, subject, heading, intro, rows, body, cta }
function planCommand(command, ctx) {
  const { project, input, facts, actor, now, to } = ctx;
  const code = project.project_code;
  const at = nowIso(now);
  const by = actor.name;
  const plan = { patch: {}, events: [], ops: [], notify: [] };
  const event = (type, summary, extra = {}) =>
    plan.events.push({ type, summary, visible_to_client: false, ...extra });
  const transition = to && to !== project.status ? { status: to } : {};

  switch (command) {
    case "review_inquiry": {
      plan.patch = {
        ...transition,
        review_outcome: clip(input.outcome, 1000),
        next_action: clip(input.next_action, 300),
        next_action_due: input.next_action_due,
      };
      event("review_completed", `Inquiry reviewed: ${clip(input.outcome, 300)}`, {
        client_summary: "The studio has reviewed your request and started scope review.",
        visible_to_client: true,
        details: { outcome: input.outcome, next_action: input.next_action },
      });
      if (input.consultation_needed) {
        plan.ops.push({
          op: "create",
          entity: "Consultation",
          as: "consultation",
          data: { project_id: project.id, project_code: code, status: "required", reason: clip(input.outcome, 500), duration_minutes: 30, requested_by: "studio" },
        });
        event("consultation_required", "Consultation flagged as required during review", { subject_type: "Consultation" });
      }
      break;
    }

    case "send_quote": {
      const quote = facts.quote;
      const totals = quoteTotals(quote, facts.settings);
      if (isNetTerms(totals.payment_terms) || quote.terms_reason) {
        plan.ops.push({
          op: "create",
          entity: "Approval",
          as: "terms",
          data: {
            project_id: project.id,
            project_code: code,
            kind: "payment_terms",
            subject_type: "Quote",
            subject_id: quote.id,
            subject_label: `Quote v${quote.version} terms: ${PAYMENT_TERMS[totals.payment_terms].label}${totals.payment_terms === "deposit" ? ` (${totals.deposit_percent}% deposit)` : ""}`,
            status: "approved",
            decider: "studio",
            requested_by_email: actor.email,
            requested_by_name: by,
            requested_at: at,
            decided_by_email: actor.email,
            decided_by_name: by,
            decided_at: at,
            decision_note: clip(quote.terms_reason, 1000),
          },
        });
        event(isNetTerms(totals.payment_terms) ? "credit_terms_approved" : "payment_terms_changed", `Non-standard terms on quote v${quote.version}: ${PAYMENT_TERMS[totals.payment_terms].label}${totals.payment_terms === "deposit" ? ` (${totals.deposit_percent}% deposit)` : ""} — ${clip(quote.terms_reason, 300)}`, { subject_type: "Quote", subject_id: quote.id });
      }
      if (String(quote.margin_exception_reason ?? "").trim()) {
        plan.patch = { ...(plan.patch ?? {}), margin_exception_reason: clip(quote.margin_exception_reason, 1000) };
        event("margin_exception", `Quote v${quote.version} below the margin target: ${clip(quote.margin_exception_reason, 300)}`, { subject_type: "Quote", subject_id: quote.id });
      }
      for (const previous of facts.quotes.filter((q) => q.id !== quote.id && q.status === "sent")) {
        plan.ops.push({ op: "update", entity: "Quote", id: previous.id, data: { status: "superseded" } });
        if (previous.approval_id) {
          plan.ops.push({ op: "update", entity: "Approval", id: previous.approval_id, data: { status: "superseded" } });
        }
      }
      plan.ops.push({
        op: "create",
        entity: "Approval",
        as: "approval",
        data: {
          project_id: project.id,
          project_code: code,
          kind: "quote",
          subject_type: "Quote",
          subject_id: quote.id,
          subject_label: `Quote v${quote.version} · ${formatMoney(totals.total, quote.currency)}`,
          status: "pending",
          decider: "client",
          requested_by_email: actor.email,
          requested_by_name: by,
          requested_at: at,
          request_note: clip(quote.client_message, 2000),
        },
      });
      plan.ops.push({
        op: "update",
        entity: "Quote",
        id: quote.id,
        data: { ...totals, status: "sent", sent_at: at, sent_by: actor.email, approval_id: "$approval" },
      });
      plan.patch = {
        ...(plan.patch ?? {}),
        ...transition,
        next_action: `Awaiting client response to quote v${quote.version}`,
        next_action_due: quote.valid_until ? `${quote.valid_until}T17:00:00.000Z` : addDays(5, now),
      };
      event("quote_sent", `Quote v${quote.version} sent (${formatMoney(totals.total, quote.currency)})`, {
        client_summary: `Quote v${quote.version} is ready for your review.`,
        visible_to_client: true,
        subject_type: "Quote",
        subject_id: quote.id,
      });
      plan.notify.push({
        audience: "client",
        kind: "quote_sent",
        subject: `Your quotation is ready — ${code}`,
        heading: `Your quotation is ready.`,
        intro: `Hello ${emailFirstName(project.client_name)}, the studio has prepared quote v${quote.version} for ${emailProjectTitle(project.title)}.`,
        rows: [
          ["Project reference", code],
          ["Total", formatMoney(totals.total, quote.currency)],
          ["Payment terms", PAYMENT_TERMS[totals.payment_terms].label],
          ...(totals.deposit_amount && totals.payment_terms === "deposit" ? [["Deposit to start", `${formatMoney(totals.deposit_amount, quote.currency)} (${totals.deposit_percent}%)`]] : []),
          ...(quote.valid_until ? [["Valid until", quote.valid_until]] : []),
        ],
        body: quote.client_message ? clip(quote.client_message, 2000) : "",
        cta: { label: "Review your quote", path: `/projects/${code}?tab=approvals` },
      });
      break;
    }

    case "withdraw_quote": {
      const quote = facts.quote;
      plan.ops.push({ op: "update", entity: "Quote", id: quote.id, data: { status: "withdrawn" } });
      if (quote.approval_id) plan.ops.push({ op: "update", entity: "Approval", id: quote.approval_id, data: { status: "cancelled", decision_note: clip(input.reason, 500) } });
      plan.patch = { ...transition, next_action: clip(input.next_action, 300), next_action_due: input.next_action_due || addDays(1, now) };
      event("quote_withdrawn", `Quote v${quote.version} withdrawn: ${clip(input.reason, 300)}`, {
        client_summary: `Quote v${quote.version} was withdrawn. The studio will send a revised quote.`,
        visible_to_client: true,
        subject_type: "Quote",
        subject_id: quote.id,
      });
      plan.notify.push({
        audience: "client",
        kind: "quote_withdrawn",
        subject: `Your quotation has been withdrawn — ${code}`,
        heading: "Your quotation has been withdrawn.",
        intro: `Quote v${quote.version} for ${emailProjectTitle(project.title)} is no longer open. The studio will follow up with a revised quote.`,
        rows: [["Project reference", code]],
        cta: { label: "Open your project", path: `/projects/${code}` },
      });
      break;
    }

    case "record_payment": {
      const amount = money(input.amount);
      const after = money(facts.finance.net_paid + facts.finance.credited + amount);
      const balance = Math.max(0, money(facts.finance.approved_total - after));
      plan.ops.push({
        op: "create",
        entity: "ProjectPayment",
        data: {
          project_id: project.id,
          project_code: code,
          kind: "payment",
          amount,
          method: input.method,
          reference: clip(input.reference, 200),
          received_at: input.received_at || at.slice(0, 10),
          note: clip(input.note, 1000),
          status: "recorded",
          recorded_by: actor.email,
          provider: "manual",
        },
      });
      plan.refreshFinance = true;
      plan.patch = {
        ...transition,
        payment_note: `${formatMoney(amount)} by ${PAYMENT_METHODS[input.method] ?? input.method} (${clip(input.reference, 120)})`,
        payment_recorded_at: at,
        ...(to === "payment_satisfied" ? { next_action: "Start creative development", next_action_due: addDays(2, now) } : {}),
      };
      event("payment_recorded", `Payment received: ${formatMoney(amount)} by ${PAYMENT_METHODS[input.method] ?? input.method}, ref ${clip(input.reference, 120)}${input.note ? ` — ${clip(input.note, 200)}` : ""}`, {
        client_summary: `Payment of ${formatMoney(amount)} received. ${balance > 0 ? `Balance due: ${formatMoney(balance)}.` : "Paid in full."}`,
        visible_to_client: true,
        subject_type: "ProjectPayment",
        details: { amount, method: input.method, reference: input.reference, balance_after: balance },
      });
      plan.notify.push({
        audience: "client",
        kind: "payment_received",
        subject: `Payment received — ${code}`,
        heading: "Payment received. Thank you.",
        intro: `We've recorded your payment for ${emailProjectTitle(project.title)}.`,
        rows: [
          ["Project reference", code],
          ["Amount received", formatMoney(amount)],
          ["Received on", input.received_at || at.slice(0, 10)],
          ["Paid to date", formatMoney(money(facts.finance.net_paid + amount))],
          ["Balance due", balance > 0 ? formatMoney(balance) : "Paid in full"],
        ],
        cta: { label: "View your project", path: `/projects/${code}?tab=overview#payment` },
      });
      break;
    }

    case "void_payment": {
      const entry = facts.payments.find((p) => p.id === input.payment_id);
      plan.ops.push({ op: "update", entity: "ProjectPayment", id: entry.id, data: { status: "voided", void_reason: clip(input.reason, 500), voided_at: at, voided_by: actor.email } });
      plan.refreshFinance = true;
      event("payment_voided", `Ledger entry voided (${entry.kind} ${formatMoney(entry.amount)}, ref ${entry.reference || "—"}): ${clip(input.reason, 300)}`, {
        client_summary: "The studio corrected a payment record.",
        visible_to_client: entry.kind !== "credit",
        subject_type: "ProjectPayment",
        subject_id: entry.id,
      });
      break;
    }

    case "record_refund": {
      const amount = money(input.amount);
      plan.ops.push({
        op: "create",
        entity: "ProjectPayment",
        data: { project_id: project.id, project_code: code, kind: "refund", amount, method: input.method, reference: clip(input.reference, 200), received_at: input.received_at || at.slice(0, 10), note: clip(input.reason, 1000), status: "recorded", recorded_by: actor.email, provider: "manual" },
      });
      plan.refreshFinance = true;
      event("refund_recorded", `Refund issued: ${formatMoney(amount)} by ${PAYMENT_METHODS[input.method] ?? input.method}, ref ${clip(input.reference, 120)} — ${clip(input.reason, 300)}`, {
        client_summary: `Refund of ${formatMoney(amount)} issued.`,
        visible_to_client: true,
        subject_type: "ProjectPayment",
      });
      plan.notify.push({
        audience: "client",
        kind: "refund_issued",
        subject: `Refund issued — ${code}`,
        heading: "Your refund has been issued.",
        intro: `The studio has issued a refund for ${emailProjectTitle(project.title)}.`,
        rows: [["Project reference", code], ["Refund", formatMoney(amount)], ["Method", PAYMENT_METHODS[input.method] ?? input.method]],
        body: clip(input.client_message, 1000),
        cta: { label: "View your project", path: `/projects/${code}?tab=overview#payment` },
      });
      break;
    }

    case "record_credit": {
      const amount = money(input.amount);
      plan.ops.push({
        op: "create",
        entity: "ProjectPayment",
        data: { project_id: project.id, project_code: code, kind: "credit", amount, method: "other", reference: "credit", received_at: at.slice(0, 10), note: clip(input.reason, 1000), status: "recorded", recorded_by: actor.email, provider: "manual" },
      });
      plan.refreshFinance = true;
      event("credit_applied", `Credit applied: ${formatMoney(amount)} — ${clip(input.reason, 300)}`, {
        client_summary: `A credit of ${formatMoney(amount)} was applied to your balance.`,
        visible_to_client: true,
        subject_type: "ProjectPayment",
      });
      break;
    }

    case "set_payment_terms": {
      const net = isNetTerms(input.terms);
      plan.patch = {
        ...transition,
        payment_terms: input.terms,
        terms_reason: clip(input.reason, 1000),
        terms_approved_by: actor.email,
        terms_approved_at: at,
        ...(to === "payment_satisfied" ? { next_action: "Start creative development", next_action_due: addDays(2, now) } : {}),
      };
      plan.refreshFinance = true;
      plan.ops.push({
        op: "create",
        entity: "Approval",
        data: {
          project_id: project.id,
          project_code: code,
          kind: "payment_terms",
          subject_type: "Project",
          subject_id: project.id,
          subject_label: `Payment terms: ${PAYMENT_TERMS[input.terms].label}`,
          status: "approved",
          decider: "studio",
          requested_by_email: actor.email,
          requested_by_name: by,
          requested_at: at,
          decided_by_email: actor.email,
          decided_by_name: by,
          decided_at: at,
          decision_note: clip(input.reason, 1000),
        },
      });
      event(net ? "credit_terms_approved" : "payment_terms_changed", `Payment terms set to ${PAYMENT_TERMS[input.terms].label} (was ${PAYMENT_TERMS[facts.finance.terms]?.label ?? facts.finance.terms}): ${clip(input.reason, 300)}`, {
        client_summary: `Payment terms: ${PAYMENT_TERMS[input.terms].label}.`,
        visible_to_client: true,
      });
      break;
    }

    case "confirm_client_email": {
      plan.patch = { client_link_status: "confirmed", client_confirmed_at: at, client_confirmed_via: "studio_attestation" };
      event("client_email_confirmed", `Client email ${project.client_email} confirmed by the studio: ${clip(input.reason, 300)}`);
      break;
    }

    case "send_portal_invite": {
      const email = lower(input.email || project.client_email);
      plan.patch = email !== lower(project.client_email) ? { client_email: email, client_link_status: "pending" } : {};
      event("portal_invite_sent", `Portal invitation sent to ${email}`);
      plan.notify.push({
        audience: "client",
        kind: "portal_invite",
        to: email,
        claim: "invite",
        subject: `Your ORA project page — ${code}`,
        heading: "Your project page is ready.",
        intro: `Hello ${emailFirstName(project.client_name)}, follow ${emailProjectTitle(project.title)} with the studio: quotes, artwork approvals, payments and delivery, in one place.`,
        rows: [["Project reference", code]],
        body: clip(input.message, 1000),
        cta: { label: "Open your project", path: `/projects/${code}` },
      });
      break;
    }

    case "set_schedule": {
      const patch = {};
      if (input.promised_date) patch.confirmed_delivery = input.promised_date;
      if (input.expected_ship_date !== undefined) patch.expected_ship_date = input.expected_ship_date || "";
      if (input.requested_date !== undefined) patch.target_date = input.requested_date || null;
      if (input.fulfilment_method) patch.fulfilment_method = input.fulfilment_method;
      if (input.ship_to) patch.ship_to = Object.fromEntries(Object.entries(input.ship_to).map(([k, v]) => [k, clip(v, 160)]));
      plan.patch = patch;
      const parts = [
        input.promised_date ? `promised ${input.promised_date}` : "",
        input.expected_ship_date ? `expected ready ${input.expected_ship_date}` : "",
        input.fulfilment_method ? `delivery by ${input.fulfilment_method}` : "",
        input.ship_to ? "ship-to address updated" : "",
      ].filter(Boolean);
      const newPromise = input.promised_date && input.promised_date !== String(project.confirmed_delivery || "").slice(0, 10);
      event("schedule_set", `Schedule: ${parts.join(", ") || "updated"}`, {
        client_summary: newPromise ? `Your delivery date is confirmed for ${input.promised_date}.` : input.fulfilment_method && input.fulfilment_method !== project.fulfilment_method ? `Delivery method: ${input.fulfilment_method === "pickup" ? "local pickup" : input.fulfilment_method}.` : "",
        visible_to_client: !!newPromise || (!!input.fulfilment_method && input.fulfilment_method !== project.fulfilment_method),
      });
      if (newPromise && input.notify_client) {
        plan.notify.push({
          audience: "client",
          kind: "delivery_date_confirmed",
          subject: `Your delivery date — ${code}`,
          heading: "Your delivery date is confirmed.",
          intro: `${emailProjectTitle(project.title)} is scheduled for ${input.promised_date}.`,
          rows: [["Project reference", code], ["Promised date", input.promised_date]],
          cta: { label: "View your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "record_delay": {
      const previous = project.confirmed_delivery ? String(project.confirmed_delivery).slice(0, 10) : "not yet set";
      plan.patch = { confirmed_delivery: input.promised_date, delay_count: Number(project.delay_count || 0) + 1 };
      event("delay_recorded", `Delay: promised date ${previous} → ${input.promised_date}. ${clip(input.reason, 300)}`, {
        client_summary: `Updated delivery date: ${input.promised_date}. ${clip(input.client_message, 1000)}`,
        visible_to_client: true,
        details: { previous, reason: input.reason },
      });
      if (input.notify_client !== false) {
        plan.notify.push({
          audience: "client",
          kind: "delay_notice",
          subject: `An update on your delivery date — ${code}`,
          heading: "Your delivery date has changed.",
          intro: `We're sorry: ${emailProjectTitle(project.title)} needs more time.`,
          rows: [["Project reference", code], ["Previous date", previous], ["New date", input.promised_date]],
          body: clip(input.client_message, 2000),
          cta: { label: "View your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "save_supplier_order": {
      const data = {
        role: input.role,
        supplier_name: clip(input.supplier_name, 160),
        reference: clip(input.reference, 160),
        status: input.status,
        ordered_at: input.ordered_at || "",
        expected_at: input.expected_at || "",
        received_at: input.received_at || (input.status === "received" ? at.slice(0, 10) : ""),
        cost: input.cost === undefined || input.cost === null || input.cost === "" ? null : money(input.cost),
        notes: clip(input.notes, 1000),
        recorded_by: actor.email,
      };
      if (input.supplier_order_id) plan.ops.push({ op: "update", entity: "SupplierOrder", id: input.supplier_order_id, data });
      else plan.ops.push({ op: "create", entity: "SupplierOrder", data: { project_id: project.id, project_code: code, ...data } });
      event("supplier_order_saved", `Supplier order (${input.role}): ${clip(input.supplier_name, 80)}${input.reference ? ` ref ${clip(input.reference, 60)}` : ""} — ${input.status}${input.expected_at ? `, expected ${input.expected_at}` : ""}`, { subject_type: "SupplierOrder", subject_id: input.supplier_order_id || "" });
      break;
    }

    case "record_cost": {
      plan.ops.push({ op: "create", entity: "ProjectCost", data: { project_id: project.id, project_code: code, category: input.category, description: clip(input.description, 300), amount: money(input.amount), incurred_at: input.incurred_at || at.slice(0, 10), recorded_by: actor.email, status: "active" } });
      event("cost_recorded", `Cost (${input.category}): ${formatMoney(input.amount)} — ${clip(input.description, 200)}`, { subject_type: "ProjectCost" });
      break;
    }

    case "remove_cost": {
      const cost = facts.costs.find((c) => c.id === input.cost_id);
      plan.ops.push({ op: "update", entity: "ProjectCost", id: cost.id, data: { status: "removed" } });
      event("cost_removed", `Cost removed (${cost.category} ${formatMoney(cost.amount)}): ${clip(input.reason, 300)}`, { subject_type: "ProjectCost", subject_id: cost.id });
      break;
    }

    case "set_margin_exception": {
      plan.patch = { margin_exception_reason: clip(input.reason, 1000) };
      event("margin_exception", `Margin exception explained: ${clip(input.reason, 300)}`);
      break;
    }

    case "record_qc": {
      const attempt = (facts.qcChecks?.length ?? 0) + 1;
      const checklist = (input.checklist ?? []).map((item) => ({ key: clip(item.key, 40), label: clip(item.label, 160), ok: item.ok === true, note: clip(item.note, 300) }));
      plan.ops.push({ op: "create", entity: "QualityCheck", data: { project_id: project.id, project_code: code, attempt, checklist, result: input.result, notes: clip(input.notes, 2000), inspected_by: by, inspected_at: at } });
      if (input.result === "passed") {
        plan.patch = {
          qc_status: "passed",
          qc_passed_at: at,
          next_action: facts.finance.release_allowed
            ? ["shipping", "pickup"].includes(project.fulfilment_method) ? "Release the order for delivery" : "Choose shipping or pickup, then release"
            : `Collect the balance (${formatMoney(facts.finance.balance_due)}) before release`,
          next_action_due: addDays(1, now),
        };
        event("qc_passed", `Quality inspection ${attempt} passed${input.notes ? `: ${clip(input.notes, 300)}` : ""}`, { client_summary: "Your order passed quality inspection.", visible_to_client: true, subject_type: "QualityCheck" });
        if (!facts.finance.release_allowed && facts.finance.approved_total) {
          plan.notify.push({
            audience: "client",
            kind: "balance_due",
            subject: `Your order is ready — balance due — ${code}`,
            heading: "Your order passed inspection.",
            intro: `${emailProjectTitle(project.title)} is finished and inspected. The remaining balance is due before it ships or is picked up.`,
            rows: [["Project reference", code], ["Balance due", formatMoney(facts.finance.balance_due)]],
            cta: { label: "View your project", path: `/projects/${code}?tab=overview#payment` },
          });
        }
      } else {
        plan.patch = { ...transition, qc_status: "failed", next_action: `Rework: ${clip(input.notes, 240)}`, next_action_due: addDays(2, now) };
        event("qc_failed", `Quality inspection ${attempt} failed — back to production: ${clip(input.notes, 300)}`, { subject_type: "QualityCheck", details: { failed: checklist.filter((i) => !i.ok).map((i) => i.label) } });
      }
      break;
    }

    case "mark_packed": {
      const data = { method: project.fulfilment_method === "pickup" ? "pickup" : "shipping", status: "packed", packed_at: at, packages: Number(input.packages) || 1 };
      if (facts.fulfillment) plan.ops.push({ op: "update", entity: "ProjectFulfillment", id: facts.fulfillment.id, data });
      else plan.ops.push({ op: "create", entity: "ProjectFulfillment", data: { project_id: project.id, project_code: code, ...data } });
      plan.patch = { fulfilment_status: "packed", next_action: data.method === "pickup" ? "Schedule the pickup" : "Ship and record tracking", next_action_due: addDays(1, now) };
      event("order_packed", `Packed (${data.packages} package${data.packages === 1 ? "" : "s"})${input.note ? `: ${clip(input.note, 200)}` : ""}`, { client_summary: "Your order is packed.", visible_to_client: true });
      break;
    }

    case "record_shipment": {
      const url = trackingUrl(input.carrier, input.tracking_number, input.tracking_url);
      const data = { method: "shipping", status: "shipped", carrier: clip(input.carrier, 60), tracking_number: clip(input.tracking_number, 80), tracking_url: url, shipped_at: input.shipped_at || at };
      if (facts.fulfillment) plan.ops.push({ op: "update", entity: "ProjectFulfillment", id: facts.fulfillment.id, data });
      else plan.ops.push({ op: "create", entity: "ProjectFulfillment", data: { project_id: project.id, project_code: code, ...data } });
      plan.patch = { fulfilment_status: "shipped", shipped_at: data.shipped_at, next_action: "Confirm delivery", next_action_due: addDays(5, now) };
      event("order_shipped", `Shipped with ${data.carrier}, tracking ${data.tracking_number}`, { client_summary: `Shipped with ${data.carrier}. Tracking: ${data.tracking_number}.`, visible_to_client: true });
      plan.notify.push({
        audience: "client",
        kind: "order_shipped",
        subject: `Your order has shipped — ${code}`,
        heading: "Your order is on its way.",
        intro: `${emailProjectTitle(project.title)} has shipped.`,
        rows: [["Project reference", code], ["Carrier", data.carrier], ["Tracking number", data.tracking_number], ...(url ? [["Track it", url]] : [])],
        body: clip(input.client_message, 1000),
        cta: { label: "Track your order", path: `/projects/${code}?tab=overview#delivery` },
      });
      break;
    }

    case "schedule_pickup": {
      const data = { method: "pickup", status: "ready_for_pickup", pickup_start: input.pickup_start, pickup_end: input.pickup_end || "", pickup_location: clip(input.pickup_location, 300) };
      if (facts.fulfillment) plan.ops.push({ op: "update", entity: "ProjectFulfillment", id: facts.fulfillment.id, data });
      else plan.ops.push({ op: "create", entity: "ProjectFulfillment", data: { project_id: project.id, project_code: code, ...data } });
      const when = formatSlot(input.pickup_start, input.timezone || "America/New_York");
      plan.patch = { fulfilment_status: "ready_for_pickup", next_action: `Pickup ${when}`, next_action_due: input.pickup_end || input.pickup_start };
      event("pickup_scheduled", `Ready for pickup ${when} at ${data.pickup_location}`, { client_summary: `Ready for pickup: ${when}, ${data.pickup_location}.`, visible_to_client: true });
      plan.notify.push({
        audience: "client",
        kind: "pickup_ready",
        subject: `Your order is ready for pickup — ${code}`,
        heading: "Your order is ready for pickup.",
        intro: `${emailProjectTitle(project.title)} is packed and waiting for you.`,
        rows: [["Project reference", code], ["When", when + (input.pickup_end ? ` – ${formatSlot(input.pickup_end, input.timezone || "America/New_York")}` : "")], ["Where", data.pickup_location]],
        body: clip(input.client_message, 1000),
        cta: { label: "View pickup details", path: `/projects/${code}?tab=overview#delivery` },
      });
      break;
    }

    case "record_delivery":
    case "confirm_receipt": {
      const byClient = command === "confirm_receipt";
      const data = { status: "delivered", delivered_at: at, confirmed_by: byClient ? "client" : "studio", confirmation_note: clip(input.note, 1000), ...(project.fulfilment_method === "pickup" ? { pickup_confirmed_at: at } : {}) };
      if (facts.fulfillment) plan.ops.push({ op: "update", entity: "ProjectFulfillment", id: facts.fulfillment.id, data });
      else plan.ops.push({ op: "create", entity: "ProjectFulfillment", data: { project_id: project.id, project_code: code, method: project.fulfilment_method === "pickup" ? "pickup" : "shipping", ...data } });
      plan.patch = { ...transition, fulfilment_status: "delivered", delivered_at: at, delivery_confirmed_by: byClient ? "client" : "studio", next_action: "", next_action_due: null };
      plan.refreshFinance = true;
      event(byClient ? "receipt_confirmed" : "delivery_recorded", byClient ? `Client confirmed receipt${input.note ? `: ${clip(input.note, 300)}` : ""}` : `Delivery recorded: ${clip(input.note, 300)}`, {
        client_summary: byClient ? "You confirmed you received your order." : "Your order was delivered.",
        visible_to_client: true,
      });
      if (byClient) plan.notify.push(studioAlert(project, "receipt_confirmed", `Order received — ${code}`, `${project.client_name} confirmed they received the order.${input.note ? ` Note: ${clip(input.note, 1000)}` : ""}`, "production"));
      plan.notify.push({
        audience: "client",
        kind: "status_completed",
        subject: `Project complete — ${code}`,
        heading: "Your project is complete.",
        intro: `Thank you for working with ORA Collective Studios on ${emailProjectTitle(project.title)}.${facts.finance.on_terms && facts.finance.balance_due > 0 ? ` Your balance of ${formatMoney(facts.finance.balance_due)} is due within ${PAYMENT_TERMS[facts.finance.terms].days} days.` : ""} If anything isn't right, report it from your project page. When you're ready for more, you can reorder in one step.`,
        rows: [["Project reference", code]],
        cta: { label: "View your project", path: `/projects/${code}` },
      });
      break;
    }

    case "report_issue": {
      const fromClient = actor.role === "client";
      plan.ops.push({ op: "create", entity: "ProjectIssue", data: { project_id: project.id, project_code: code, category: input.category, description: clip(input.description, 2000), status: "open", reported_by_role: fromClient ? "client" : "studio", reported_by_email: actor.email } });
      plan.patch = fromClient ? { next_action: "Respond to the reported issue", next_action_due: addDays(1, now) } : {};
      event("issue_reported", `${fromClient ? "Client reported" : "Studio logged"} an issue (${input.category.replace(/_/g, " ")}): ${clip(input.description, 300)}`, {
        client_summary: fromClient ? "You reported an issue. The studio will respond." : "",
        visible_to_client: fromClient,
        subject_type: "ProjectIssue",
      });
      if (fromClient) plan.notify.push(studioAlert(project, "issue_reported", `Issue reported — ${code}`, `${input.category.replace(/_/g, " ")}: ${clip(input.description, 1500)}`, "production", "issues"));
      break;
    }

    case "resolve_issue": {
      const issue = facts.issues.find((i) => i.id === input.issue_id);
      plan.ops.push({ op: "update", entity: "ProjectIssue", id: issue.id, data: { status: "resolved", resolution: clip(input.resolution, 2000), resolved_at: at, resolved_by: actor.email } });
      const told = issue.reported_by_role === "client";
      event("issue_resolved", `Issue resolved: ${clip(input.resolution, 300)}`, { client_summary: told ? `The studio resolved your issue: ${clip(input.resolution, 1000)}` : "", visible_to_client: told, subject_type: "ProjectIssue", subject_id: issue.id });
      if (told && input.notify_client !== false) {
        plan.notify.push({
          audience: "client",
          kind: "issue_resolved",
          subject: `Your reported issue — ${code}`,
          heading: "An update on the issue you reported.",
          intro: `About ${emailProjectTitle(project.title)}:`,
          rows: [["Project reference", code]],
          body: clip(input.resolution, 2000),
          cta: { label: "View your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "archive_project":
      plan.patch = { archived_at: at, archived_by: actor.email };
      event("project_archived", `Archived${input.note ? `: ${clip(input.note, 300)}` : ""}`);
      break;

    case "unarchive_project":
      plan.patch = { archived_at: "", archived_by: "" };
      event("project_unarchived", "Restored from the archive");
      break;

    case "start_creative": {
      plan.patch = { ...transition, next_action: clip(input.next_action, 300), next_action_due: input.next_action_due };
      event("creative_started", "Creative development started", {
        client_summary: "Creative development has started.",
        visible_to_client: true,
      });
      break;
    }

    case "request_artwork_approval": {
      const round = facts.openRound;
      const kind = round ? "revision" : "artwork";
      const fileIds = [...new Set(input.file_ids)];
      for (const pending of facts.approvals.filter((a) => (a.kind === "artwork" || a.kind === "revision") && a.status === "pending")) {
        plan.ops.push({ op: "update", entity: "Approval", id: pending.id, data: { status: "superseded" } });
      }
      for (const file of facts.files) {
        if (fileIds.includes(file.id) && file.visible_to_client === false) {
          plan.ops.push({ op: "update", entity: "ProjectFile", id: file.id, data: { visible_to_client: true } });
        }
      }
      const label = round ? `Revision round ${round.number}` : "Artwork for approval";
      plan.ops.push({
        op: "create",
        entity: "Approval",
        as: "approval",
        data: {
          project_id: project.id,
          project_code: code,
          kind,
          subject_type: round ? "RevisionRound" : "Project",
          subject_id: round ? round.id : project.id,
          subject_label: label,
          file_ids: fileIds,
          status: "pending",
          decider: "client",
          requested_by_email: actor.email,
          requested_by_name: by,
          requested_at: at,
          request_note: clip(input.note, 2000),
        },
      });
      if (round) {
        plan.ops.push({
          op: "update",
          entity: "RevisionRound",
          id: round.id,
          data: { status: "delivered", delivered_at: at, delivered_note: clip(input.note, 2000), file_ids: fileIds, approval_id: "$approval" },
        });
      }
      plan.patch = { ...transition, next_action: "Awaiting client artwork decision", next_action_due: addDays(3, now) };
      event(round ? "revision_delivered" : "artwork_sent", `${label} sent to the client (${fileIds.length} file${fileIds.length === 1 ? "" : "s"})`, {
        client_summary: `${label} is ready for your approval.`,
        visible_to_client: true,
        subject_type: round ? "RevisionRound" : "Approval",
        subject_id: round ? round.id : "",
        details: { file_ids: fileIds },
      });
      plan.notify.push({
        audience: "client",
        kind: "artwork_ready",
        subject: `Artwork ready for your approval — ${code}`,
        heading: "Your artwork is ready for review.",
        intro: `${label} for ${emailProjectTitle(project.title)} is waiting for your approval. Approve it, or tell the studio what to change.`,
        rows: [["Project reference", code]],
        body: clip(input.note, 2000),
        cta: { label: "Review artwork", path: `/projects/${code}?tab=approvals` },
      });
      break;
    }

    case "authorize_production": {
      plan.ops.push({
        op: "create",
        entity: "Approval",
        as: "approval",
        data: {
          project_id: project.id,
          project_code: code,
          kind: "production",
          subject_type: "Project",
          subject_id: project.id,
          subject_label: "Production authorization",
          status: "approved",
          decider: "studio",
          requested_by_email: actor.email,
          requested_by_name: by,
          requested_at: at,
          decided_by_email: actor.email,
          decided_by_name: by,
          decided_at: at,
          decision_note: clip(input.note, 1000),
        },
      });
      plan.patch = { ...transition, production_authorized_at: at, next_action: "Schedule production", next_action_due: addDays(2, now) };
      event("production_authorized", "Production authorized", {
        client_summary: "Production is authorized.",
        visible_to_client: true,
        details: { quote_id: facts.acceptedQuote?.id, artwork_approval_id: facts.latestArtworkApproval?.id },
      });
      plan.notify.push({
        audience: "client",
        kind: "production_authorized",
        subject: `Production authorized — ${code}`,
        heading: "Your order is going into production.",
        intro: `Production for ${emailProjectTitle(project.title)} is authorized. The studio will keep your project page updated.`,
        rows: [["Project reference", code]],
        cta: { label: "Track your project", path: `/projects/${code}` },
      });
      break;
    }

    case "advance_production": {
      const defaultNext = to === "delivery" ? (project.fulfilment_method === "pickup" ? "Pack and schedule the pickup" : "Pack, ship and record tracking") : to === "quality_inspection" ? "Inspect the order" : `Move to ${statusLabel(nextAfter(to))}`;
      plan.patch = { ...transition, next_action: clip(input.next_action, 300) || defaultNext, next_action_due: input.next_action_due || addDays(to === "delivery" ? 1 : 3, now) };
      if (to === "production" && project.qc_status === "failed") plan.patch.qc_status = "pending";
      if (to === "completed") plan.patch = { ...transition, next_action: "", next_action_due: null };
      event("production_advanced", `Moved to ${statusLabel(to)}${input.note ? `: ${clip(input.note, 300)}` : ""}`, {
        client_summary: `Your project moved to ${statusLabel(to).toLowerCase()}.`,
        visible_to_client: true,
      });
      if (to === "delivery" || to === "completed") {
        plan.notify.push({
          audience: "client",
          kind: `status_${to}`,
          subject: to === "delivery" ? `Your order is on its way — ${code}` : `Project complete — ${code}`,
          heading: to === "delivery" ? "Your order is on its way." : "Your project is complete.",
          intro:
            to === "delivery"
              ? `${emailProjectTitle(project.title)} has passed inspection and is being delivered.`
              : `Thank you for working with ORA Collective Studios on ${emailProjectTitle(project.title)}.`,
          rows: [["Project reference", code]],
          body: clip(input.client_message, 2000),
          cta: { label: "Open your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "hold_project": {
      plan.patch = {
        status: "on_hold",
        hold_reason: clip(input.reason, 1000),
        hold_resolution: clip(input.resolution, 1000),
        hold_previous_status: project.status,
        hold_since: at,
        next_action: `Resolve hold: ${clip(input.resolution, 260)}`,
        next_action_due: input.next_action_due,
      };
      event("project_held", `On hold: ${clip(input.reason, 300)} · Resolution: ${clip(input.resolution, 300)}`, {
        client_summary: input.client_message ? clip(input.client_message, 1000) : "The project is paused while the studio resolves an open question.",
        visible_to_client: true,
      });
      if (input.notify_client) {
        plan.notify.push({
          audience: "client",
          kind: "project_held",
          subject: `Your project is paused — ${code}`,
          heading: "Your project is paused.",
          intro: `${emailProjectTitle(project.title)} is on hold for now.`,
          rows: [["Project reference", code]],
          body: clip(input.client_message, 2000),
          cta: { label: "Open your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "resume_project": {
      plan.patch = {
        ...transition,
        hold_reason: "",
        hold_resolution: "",
        hold_previous_status: "",
        hold_since: "",
        next_action: clip(input.next_action, 300),
        next_action_due: input.next_action_due,
      };
      event("project_resumed", `Resumed (${statusLabel(to)}): ${clip(input.note, 300)}`, {
        client_summary: "The project has resumed.",
        visible_to_client: true,
        details: { held_reason: project.hold_reason, held_since: project.hold_since },
      });
      break;
    }

    case "cancel_project": {
      plan.patch = { status: "cancelled", cancel_reason: clip(input.reason, 1000), next_action: "", next_action_due: null };
      for (const pending of facts.approvals.filter((a) => a.status === "pending")) {
        plan.ops.push({ op: "update", entity: "Approval", id: pending.id, data: { status: "cancelled" } });
      }
      for (const quote of facts.quotes.filter((q) => q.status === "sent")) {
        plan.ops.push({ op: "update", entity: "Quote", id: quote.id, data: { status: "withdrawn" } });
      }
      event("project_cancelled", `Cancelled: ${clip(input.reason, 300)}`, {
        client_summary: input.client_message ? clip(input.client_message, 1000) : "This project has been closed.",
        visible_to_client: true,
      });
      if (input.notify_client) {
        plan.notify.push({
          audience: "client",
          kind: "project_cancelled",
          subject: `Your project has been closed — ${code}`,
          heading: "Your project has been closed.",
          intro: `The studio has closed ${emailProjectTitle(project.title)}.`,
          rows: [["Project reference", code]],
          body: clip(input.client_message, 2000),
          cta: { label: "Open your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "set_next_action": {
      plan.patch = { next_action: clip(input.next_action, 300), next_action_due: input.next_action_due };
      if (input.owner_email !== undefined) plan.patch.owner_email = lower(input.owner_email);
      if (input.priority) plan.patch.priority = input.priority;
      if (input.internal_notes !== undefined) plan.patch.internal_notes = clip(input.internal_notes, 4000);
      event("next_action_set", `Next action: ${clip(input.next_action, 300)} (due ${String(input.next_action_due).slice(0, 10)})`);
      break;
    }

    case "set_revision_allowance": {
      plan.patch = { revision_allowance: Number(input.allowance) };
      event("revision_allowance_changed", `Included revision rounds set to ${input.allowance}: ${clip(input.reason, 300)}`, {
        client_summary: `Your project now includes ${input.allowance} revision round${Number(input.allowance) === 1 ? "" : "s"}.`,
        visible_to_client: true,
      });
      break;
    }

    case "post_update": {
      // Client update: customer-visible and emailed by default when the project has an address.
      // The note comes from the same composer the studio previews, so the two always agree.
      const visible = input.visible_to_client !== false;
      const message = clip(input.message, 2000);
      const emailed = visible && input.send_email !== false && !!lower(project.client_email);
      event(visible ? "studio_update" : "internal_note", message, {
        client_summary: visible ? message : "",
        visible_to_client: visible,
        details: { emailed, client_email: lower(project.client_email) },
      });
      if (emailed) plan.notify.push(composeClientUpdate(project, { message }, { studioEmail: facts.settings?.studio_email }));
      break;
    }

    case "internal_note": {
      // Private to the studio: no client summary and never a notification.
      event("internal_note", clip(input.message, 2000), { visible_to_client: false, details: { internal: true } });
      break;
    }

    case "request_client_action": {
      const request = clip(input.request, 2000);
      const due = String(input.due_date ?? "").trim();
      const emailed = input.send_email !== false && !!lower(project.client_email);
      plan.ops.push({
        op: "create",
        entity: "ClientActionRequest",
        as: "action",
        data: {
          project_id: project.id,
          project_code: code,
          request,
          due_date: due,
          status: "outstanding",
          requested_by_email: actor.email,
          requested_by_name: by,
          requested_at: at,
        },
      });
      event("client_action_requested", request, {
        client_summary: request,
        visible_to_client: true,
        subject_type: "ClientActionRequest",
        details: { due_date: due, emailed },
      });
      if (emailed) plan.notify.push(composeActionRequest(project, { request, due_date: due }, { studioEmail: facts.settings?.studio_email }));
      break;
    }

    case "resolve_client_action": {
      const action = facts.action;
      plan.ops.push({
        op: "update",
        entity: "ClientActionRequest",
        id: action.id,
        data: {
          status: "resolved",
          resolution_note: clip(input.resolution, 1000),
          resolved_by_email: actor.email,
          resolved_by_name: by,
          resolved_at: at,
        },
      });
      event("client_action_resolved", `${clip(action.request, 200)} — resolved: ${clip(input.resolution, 800)}`, { details: { action_id: action.id } });
      break;
    }

    case "cancel_client_action": {
      const action = facts.action;
      plan.ops.push({
        op: "update",
        entity: "ClientActionRequest",
        id: action.id,
        data: { status: "cancelled", cancel_reason: clip(input.reason, 1000), cancelled_by_email: actor.email, cancelled_at: at },
      });
      event("client_action_cancelled", `${clip(action.request, 200)} — cancelled: ${clip(input.reason, 800)}`, { details: { action_id: action.id } });
      break;
    }

    case "log_phone_follow_up": {
      const next = String(input.next_follow_up_at ?? "").trim();
      plan.ops.push({
        op: "create",
        entity: "PhoneFollowUp",
        as: "call",
        data: {
          project_id: project.id,
          project_code: code,
          occurred_at: nowIso(input.occurred_at),
          outcome: clip(input.outcome, 1000),
          notes: clip(input.notes, 2000),
          next_follow_up_at: next,
          logged_by_email: actor.email,
          logged_by_name: by,
        },
      });
      event("phone_follow_up", `Phone follow-up: ${clip(input.outcome, 800)}${next ? ` · next ${next}` : ""}`, { details: { next_follow_up_at: next } });
      break;
    }

    case "review_file": {
      const file = facts.file;
      plan.ops.push({
        op: "update",
        entity: "ProjectFile",
        id: file.id,
        data: { review_status: "reviewed", reviewed_by: actor.email, reviewed_at: at, note: input.outcome === "needs_replacement" ? clip(input.note, 1000) : "" },
      });
      const replace = input.outcome === "needs_replacement";
      event("file_reviewed", `${file.file_name}: ${replace ? `needs replacement — ${clip(input.note, 300)}` : "accepted"}`, {
        client_summary: replace ? `Please replace ${file.file_name}: ${clip(input.note, 500)}` : "",
        visible_to_client: replace,
        subject_type: "ProjectFile",
        subject_id: file.id,
      });
      if (replace) {
        plan.notify.push({
          audience: "client",
          kind: "file_replacement",
          subject: `Please send a replacement file — ${code}`,
          heading: "One of your files needs replacing.",
          intro: `The studio reviewed ${emailSafeName(file.file_name)} for ${emailProjectTitle(project.title)}.`,
          rows: [["Project reference", code]],
          body: clip(input.note, 1000),
          cta: { label: "Open your files", path: `/projects/${code}?tab=files` },
        });
      }
      break;
    }

    case "add_files": {
      for (const file of input.files) {
        plan.ops.push({
          op: "create",
          entity: "ProjectFile",
          key: { project_id: project.id, file_uri: file.file_uri },
          data: {
            project_id: project.id,
            project_code: code,
            file_uri: file.file_uri,
            file_name: clip(file.file_name, 200),
            file_type: clip(file.file_type, 120),
            kind: file.kind || "proof",
            uploaded_by_name: actor.role === "client" ? project.client_name : "ORA studio",
            uploaded_by_role: actor.role === "client" ? "client" : "studio",
            uploaded_by_email: actor.email,
            visible_to_client: actor.role === "client" ? true : input.visible_to_client === true,
            review_status: actor.role === "client" ? "pending" : "reviewed",
          },
        });
      }
      const names = input.files.map((f) => clip(f.file_name, 80)).join(", ");
      const visible = actor.role === "client" || input.visible_to_client === true;
      event("files_added", `${input.files.length} file${input.files.length === 1 ? "" : "s"} added: ${names}`, {
        client_summary: visible ? `${actor.role === "client" ? "You added" : "The studio shared"} ${names}.` : "",
        visible_to_client: visible,
      });
      if (actor.role === "client") {
        plan.notify.push(studioAlert(project, "client_files", `New client files — ${code}`, `${project.client_name} added ${names}.`, "files"));
      }
      break;
    }

    case "share_file": {
      const file = facts.file;
      const share = input.visible_to_client !== false;
      plan.ops.push({ op: "update", entity: "ProjectFile", id: file.id, data: { visible_to_client: share } });
      event("file_shared", `${file.file_name} ${share ? "shared with" : "hidden from"} the client`, {
        client_summary: share ? `The studio shared ${file.file_name}.` : "",
        visible_to_client: share,
        subject_type: "ProjectFile",
        subject_id: file.id,
      });
      break;
    }

    case "require_consultation":
    case "request_consultation": {
      const fromClient = command === "request_consultation";
      plan.ops.push({
        op: "create",
        entity: "Consultation",
        as: "consultation",
        data: { project_id: project.id, project_code: code, status: "required", reason: clip(input.reason, 1000), duration_minutes: 30, requested_by: fromClient ? "client" : "studio" },
      });
      if (fromClient) plan.patch = { next_action: "Propose consultation times", next_action_due: addDays(0, now) };
      event("consultation_required", `${fromClient ? "Client requested a consultation" : "Consultation required"}: ${clip(input.reason, 300)}`, {
        client_summary: fromClient ? "You asked for a consultation. The studio will propose times." : "",
        visible_to_client: fromClient,
        subject_type: "Consultation",
      });
      if (fromClient) {
        plan.notify.push(studioAlert(project, "consultation_requested", `Consultation requested — ${code}`, clip(input.reason, 1000), "communications"));
      }
      break;
    }

    case "propose_consultation": {
      const slots = input.slots.map((slot) => ({
        start: new Date(slot.start).toISOString(),
        end: new Date(new Date(slot.start).getTime() + (Number(input.duration_minutes) || 30) * 60000).toISOString(),
      }));
      const data = {
        status: "proposed",
        proposed_slots: slots,
        duration_minutes: Number(input.duration_minutes) || 30,
        timezone: input.timezone || "America/New_York",
        attendee_email: lower(project.client_email),
      };
      if (facts.consultation) {
        plan.ops.push({ op: "update", entity: "Consultation", id: facts.consultation.id, data: { ...data, reason: input.reason ? clip(input.reason, 1000) : facts.consultation.reason } });
      } else {
        plan.ops.push({
          op: "create",
          entity: "Consultation",
          as: "consultation",
          data: { project_id: project.id, project_code: code, requested_by: "studio", reason: clip(input.reason, 1000), ...data },
        });
      }
      plan.patch = { next_action: "Awaiting client's consultation choice", next_action_due: addDays(2, now) };
      event("consultation_proposed", `Consultation times proposed (${slots.length})`, {
        client_summary: "The studio proposed consultation times. Choose the one that suits you.",
        visible_to_client: true,
        subject_type: "Consultation",
        subject_id: facts.consultation?.id ?? "",
      });
      plan.notify.push({
        audience: "client",
        kind: "consultation_proposed",
        subject: `Choose a consultation time — ${code}`,
        heading: "Let's find a time to talk.",
        intro: `The studio would like a ${data.duration_minutes}-minute consultation about ${emailProjectTitle(project.title)}. Choose the time that suits you; a calendar invitation follows.`,
        rows: [["Project reference", code], ...slots.map((slot, i) => [`Option ${i + 1}`, formatSlot(slot.start, data.timezone)])],
        body: clip(input.message, 1000),
        cta: { label: "Choose a time", path: `/projects/${code}?tab=consultation` },
      });
      break;
    }

    case "book_consultation": {
      const consultation = facts.consultation;
      const slot = consultation.proposed_slots.find((s) => s.start === input.start);
      plan.ops.push({
        op: "update",
        entity: "Consultation",
        id: consultation.id,
        data: { status: "scheduled", scheduled_start: slot.start, scheduled_end: slot.end, attendee_email: lower(project.client_email), calendar_status: "pending" },
      });
      plan.patch = { next_action: "Hold the consultation and record the outcome", next_action_due: slot.end };
      plan.effects = [{ effect: "calendar", consultation_id: consultation.id }];
      event("consultation_booked", `Consultation booked for ${formatSlot(slot.start, consultation.timezone)}`, {
        client_summary: `Consultation booked for ${formatSlot(slot.start, consultation.timezone)}.`,
        visible_to_client: true,
        subject_type: "Consultation",
        subject_id: consultation.id,
      });
      plan.notify.push(studioAlert(project, "consultation_booked", `Consultation booked — ${code}`, `${project.client_name} chose ${formatSlot(slot.start, consultation.timezone)}.`, "communications"));
      break;
    }

    case "complete_consultation": {
      plan.ops.push({ op: "update", entity: "Consultation", id: facts.consultation.id, data: { status: "completed", outcome: clip(input.outcome, 2000), next_action: clip(input.next_action, 300), completed_at: at } });
      plan.patch = { next_action: clip(input.next_action, 300), next_action_due: input.next_action_due };
      event("consultation_completed", `Consultation outcome: ${clip(input.outcome, 300)}`, {
        client_summary: "Consultation completed. Thank you for your time.",
        visible_to_client: true,
        subject_type: "Consultation",
        subject_id: facts.consultation.id,
      });
      break;
    }

    case "cancel_consultation": {
      const consultation = facts.consultation;
      plan.ops.push({ op: "update", entity: "Consultation", id: consultation.id, data: { status: "cancelled", cancelled_reason: clip(input.reason, 1000) } });
      if (consultation.calendar_event_id) plan.effects = [{ effect: "calendar_cancel", consultation_id: consultation.id }];
      const told = ["proposed", "scheduled"].includes(consultation.status);
      event("consultation_cancelled", `Consultation cancelled: ${clip(input.reason, 300)}`, {
        client_summary: told ? "The consultation was cancelled." : "",
        visible_to_client: told,
        subject_type: "Consultation",
        subject_id: consultation.id,
      });
      if (told && input.notify_client !== false) {
        plan.notify.push({
          audience: "client",
          kind: "consultation_cancelled",
          subject: `Consultation cancelled — ${code}`,
          heading: "Your consultation was cancelled.",
          intro: `The consultation about ${emailProjectTitle(project.title)} is cancelled. The studio will be in touch.`,
          rows: [["Project reference", code]],
          body: clip(input.client_message, 1000),
          cta: { label: "Open your project", path: `/projects/${code}` },
        });
      }
      break;
    }

    case "respond_quote": {
      const quote = facts.quote;
      const response = input.response;
      const quoteStatus = response === "approved" ? "accepted" : response;
      plan.ops.push({
        op: "update",
        entity: "Quote",
        id: quote.id,
        data: { status: quoteStatus, response, response_note: clip(input.note, 2000), responded_at: at, responded_by: actor.email },
      });
      if (quote.approval_id) {
        plan.ops.push({
          op: "update",
          entity: "Approval",
          id: quote.approval_id,
          data: { status: response === "approved" ? "approved" : response, decided_by_email: actor.email, decided_by_name: by, decided_at: at, decision_note: clip(input.note, 2000) },
        });
      }
      if (response === "approved") plan.refreshFinance = true;
      plan.patch =
        response === "approved"
          ? {
              ...transition,
              payment_terms: quote.payment_terms || "deposit",
              terms_reason: quote.terms_reason || "",
              ...(isNetTerms(quote.payment_terms) ? { terms_approved_by: quote.sent_by || "", terms_approved_at: quote.sent_at || at } : {}),
              next_action: to === "payment_satisfied" ? "Start creative development" : `Collect ${quote.payment_terms === "full_upfront" ? "full payment" : "the deposit"} (${formatMoney(quote.payment_terms === "full_upfront" ? quote.total : quote.deposit_amount)})`,
              next_action_due: addDays(2, now),
            }
          : { ...transition, next_action: `Client ${response === "declined" ? "declined" : "asked for changes to"} quote v${quote.version}: follow up`, next_action_due: nowIso(now) };
      const verb = { approved: "approved", changes_requested: "requested changes to", declined: "declined" }[response];
      event(response === "approved" ? "quote_approved" : response === "declined" ? "quote_declined" : "quote_changes_requested", `Client ${verb} quote v${quote.version}${input.note ? `: ${clip(input.note, 300)}` : ""}`, {
        client_summary: `You ${verb} quote v${quote.version}.`,
        visible_to_client: true,
        subject_type: "Quote",
        subject_id: quote.id,
      });
      plan.notify.push(
        studioAlert(project, `quote_${response}`, `Quote ${response === "approved" ? "approved" : response === "declined" ? "declined" : "changes requested"} — ${code}`, `${project.client_name} ${verb} quote v${quote.version}.${input.note ? ` Note: ${clip(input.note, 1000)}` : ""}`, "quotes"),
      );
      break;
    }

    case "respond_artwork": {
      const approval = facts.approval;
      const round = approval.kind === "revision" ? facts.rounds.find((r) => r.id === approval.subject_id) : null;
      if (input.decision === "approved") {
        plan.ops.push({ op: "update", entity: "Approval", id: approval.id, data: { status: "approved", decided_by_email: actor.email, decided_by_name: by, decided_at: at, decision_note: clip(input.note, 2000) } });
        if (round) plan.ops.push({ op: "update", entity: "RevisionRound", id: round.id, data: { status: "accepted" } });
        plan.patch = { next_action: "Client approved artwork: authorize production", next_action_due: nowIso(now) };
        event(round ? "revision_accepted" : "artwork_approved", `Client approved ${approval.subject_label || "the artwork"}${input.note ? `: ${clip(input.note, 300)}` : ""}`, {
          client_summary: `You approved ${approval.subject_label || "the artwork"}.`,
          visible_to_client: true,
          subject_type: "Approval",
          subject_id: approval.id,
        });
        plan.notify.push(studioAlert(project, "artwork_approved", `Artwork approved — ${code}`, `${project.client_name} approved ${approval.subject_label || "the artwork"}.`, "approvals"));
      } else {
        const next = nextRevision(project, facts.rounds);
        plan.ops.push({ op: "update", entity: "Approval", id: approval.id, data: { status: "changes_requested", decided_by_email: actor.email, decided_by_name: by, decided_at: at, decision_note: clip(input.note, 2000) } });
        if (round) plan.ops.push({ op: "update", entity: "RevisionRound", id: round.id, data: { status: "changes_requested" } });
        if (!next.included) {
          plan.ops.push({
            op: "create",
            entity: "Approval",
            as: "extra",
            data: {
              project_id: project.id,
              project_code: code,
              kind: "extra_revision",
              subject_type: "RevisionRound",
              subject_label: `Extra revision round ${next.number} (beyond the ${next.allowance} included)`,
              status: "approved",
              decider: "client",
              requested_by_email: actor.email,
              requested_by_name: by,
              requested_at: at,
              decided_by_email: actor.email,
              decided_by_name: by,
              decided_at: at,
              decision_note: "Client accepted that this round is charged separately.",
            },
          });
        }
        plan.ops.push({
          op: "create",
          entity: "RevisionRound",
          as: "round",
          data: {
            project_id: project.id,
            project_code: code,
            number: next.number,
            status: "requested",
            included: next.included,
            requested_by_email: actor.email,
            requested_by_role: "client",
            request_note: clip(input.note, 2000),
            requested_at: at,
            ...(next.included ? {} : { extra_approval_id: "$extra" }),
          },
        });
        plan.patch = { ...transition, next_action: `Revision round ${next.number} requested${next.included ? "" : " (extra, accepted by client)"}`, next_action_due: addDays(1, now) };
        event("revision_requested", `Client requested revision round ${next.number}${next.included ? "" : " (extra round, charge accepted)"}: ${clip(input.note, 300)}`, {
          client_summary: `You requested revision round ${next.number}${next.included ? "" : " (an extra round)"}.`,
          visible_to_client: true,
          subject_type: "Approval",
          subject_id: approval.id,
          details: { included: next.included, allowance: next.allowance },
        });
        plan.notify.push(studioAlert(project, "revision_requested", `Revision requested — ${code}`, `${project.client_name} requested revision round ${next.number}${next.included ? "" : " (extra, charge accepted)"}: ${clip(input.note, 1000)}`, "approvals"));
      }
      break;
    }

    case "send_message": {
      plan.ops.push({
        op: "create",
        entity: "StudioMessage",
        data: { name: project.client_name, email: lower(actor.email), message: clip(input.message, 2000), project_code: code, project_id: project.id, status: "new", source: "portal" },
      });
      event("client_message", clip(input.message, 2000), { client_summary: clip(input.message, 2000), visible_to_client: true });
      plan.notify.push(studioAlert(project, "client_message", `Message from ${emailFirstName(project.client_name)} — ${code}`, clip(input.message, 2000), "communications"));
      break;
    }

    default:
      throw new CommandError(400, "Unknown command");
  }
  return plan;
}

function studioAlert(project, kind, subject, body, tab, focus = "") {
  return {
    audience: "studio",
    kind,
    subject,
    heading: subject,
    intro: `${project.title} · ${project.client_name}`,
    rows: [["Project", project.project_code], ["Status", statusLabel(project.status)]],
    body,
    cta: { label: "Open in the studio", path: `/studio/projects/${project.project_code}?tab=${tab}${focus ? `&focus=${encodeURIComponent(focus)}` : ""}` },
    eyebrow: "ORA COLLECTIVE STUDIOS · STUDIO ALERT",
  };
}

const nextAfter = (status) => {
  const order = ["production_authorized", "production", "quality_inspection", "delivery", "completed"];
  const i = order.indexOf(status);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : status;
};

// A tracking link from the carrier's public tracking page; a link the studio typed is used only
// when it is https.
export function trackingUrl(carrier, number, given) {
  const n = encodeURIComponent(String(number ?? "").trim());
  if (given && /^https:\/\/[^\s<>"]+$/i.test(String(given).trim())) return String(given).trim().slice(0, 500);
  const c = String(carrier ?? "").toLowerCase();
  if (!n) return "";
  if (c.includes("ups")) return `https://www.ups.com/track?tracknum=${n}`;
  if (c.includes("usps")) return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${n}`;
  if (c.includes("fedex")) return `https://www.fedex.com/fedextrack/?trknbr=${n}`;
  if (c.includes("dhl")) return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${n}`;
  return "";
}

const emailSafeName = (name) => String(name ?? "your file").replace(/[<>]/g, "").slice(0, 120);

export function formatSlot(iso, timeZone = "America/New_York") {
  try {
    return new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" });
  } catch {
    return iso;
  }
}

/* ------------------------------------------------------------------ */
/* Running a command                                                   */
/* ------------------------------------------------------------------ */

// actor: { role: "studio" | "client", email, name }
export async function runCommand(sr, { actor, command, project, input = {}, command_id, expected_version, origin, now }) {
  const def = COMMANDS[command];
  if (!def || (def.actor !== actor.role && !(def.clientToo && actor.role === "client"))) throw new CommandError(400, "That action is not available.");
  if (!project) throw new CommandError(404, "Project not found");
  // Defence in depth: the server functions check ownership too, but a client command never runs
  // on a project whose email the signed-in client hasn't confirmed.
  if (actor.role === "client" && !isOwner(actor, project)) throw new CommandError(404, "Project not found");

  const prior = await rows(sr.entities.ProjectEvent, { command_id }, "occurred_at", 20);
  if (prior.length) {
    if (prior[0].project_id !== project.id) throw new CommandError(409, "That request id was already used for another project.");
    const result = await finishCommand(sr, { project, command_id, events: prior, origin, replay: true });
    return { ok: true, replayed: true, ...result };
  }

  if (def.versioned && Number(expected_version) !== Number(project.state_version ?? 0)) {
    return {
      ok: false,
      code: "stale",
      message: "Someone else changed this project after you opened it. Review the latest version, then try again.",
      current_version: project.state_version ?? 0,
    };
  }

  const facts = subjectFacts(command, await loadFacts(sr, project), input);
  const check = checkCommand(command, project, input, { ...facts, now: now ?? Date.now() });
  if (!check.ok) return { ok: false, code: check.code, message: check.message, fields: check.fields };

  const plan = planCommand(command, { project, input, facts, actor, now, to: check.to });
  const at = nowIso(now);
  const journal = {
    command,
    base_version: project.state_version ?? 0,
    patch: plan.patch,
    ops: plan.ops,
    notify: plan.notify,
    effects: plan.effects ?? [],
    refreshFinance: plan.refreshFinance === true,
  };
  const fromStatus = project.status;
  const toStatus = plan.patch.status ?? project.status;
  const records = plan.events.map((event, index) => ({
    project_id: project.id,
    project_code: project.project_code,
    type: event.type,
    from_status: fromStatus,
    to_status: toStatus,
    summary: clip(event.summary, 2000),
    client_summary: clip(event.client_summary ?? "", 2000),
    visible_to_client: event.visible_to_client === true,
    actor_email: actor.email,
    actor_name: actor.name,
    actor_role: actor.role,
    command_id,
    subject_type: event.subject_type ?? "",
    subject_id: event.subject_id ?? "",
    details: { ...(event.details ?? {}), ...(index === 0 ? { journal } : {}) },
    occurred_at: at,
  }));
  const events = [];
  for (const record of records) events.push(await sr.entities.ProjectEvent.create(record));
  const result = await finishCommand(sr, { project, command_id, events, origin, replay: false });
  return { ok: true, replayed: false, ...result };
}

// Applies a journalled command's writes. Safe to call any number of times.
async function finishCommand(sr, { project, command_id, events, origin, replay }) {
  const head = events.find((e) => e.details?.journal) ?? events[0];
  const journal = head?.details?.journal;
  if (!journal) return { project, events, deliveries: [] };

  const refs = await applyOps(sr, journal.ops ?? [], command_id);
  let current = await sr.entities.Project.get(project.id);
  const hasPatch = journal.patch && Object.keys(journal.patch).length > 0;
  if (hasPatch && current.last_command_id !== command_id) {
    const sameBase = Number(current.state_version ?? 0) === Number(journal.base_version);
    if (!replay || sameBase) {
      current = await sr.entities.Project.update(project.id, {
        ...resolveRefs(journal.patch, refs),
        state_version: Number(current.state_version ?? 0) + 1,
        last_command_id: command_id,
        last_event_at: head.occurred_at,
      });
    }
  } else if (!hasPatch && !replay) {
    current = await sr.entities.Project.update(project.id, { last_event_at: head.occurred_at });
  }

  if (journal.refreshFinance) current = await refreshFinanceCache(sr, current);

  // A deadline that moved (or was cleared) follows the project onto the studio calendar. The
  // sync records its own outcome and never throws, so a calendar problem cannot fail the action.
  const wasDeadline = deadlineOf(project);
  const isDeadline = deadlineOf(current);
  if (isDeadline?.day !== wasDeadline?.day) await syncProjectDeadline(sr, current);

  for (const effect of journal.effects ?? []) {
    if (effect.effect === "calendar") await syncCalendar(sr, effect.consultation_id, { project: current });
    if (effect.effect === "calendar_cancel") await cancelCalendar(sr, effect.consultation_id);
  }

  const deliveries = [];
  if ((journal.notify ?? []).length) {
    const settings = await loadSettings(sr);
    const base = resolveOrigin(origin);
    for (const note of journal.notify) {
      deliveries.push(await ensureDelivery(sr, { note, project: current, command_id, event_id: head.id, settings, origin: base }));
    }
  }
  return { project: current, events, deliveries: deliveries.map(deliveryView) };
}

// Stores the ledger's summary on the project (balance, status) so lists and queues need no
// ledger reads. Not a state change: state_version is left alone.
export async function refreshFinanceCache(sr, project) {
  const [quotes, payments, settings] = await Promise.all([
    rows(sr.entities.Quote, { project_id: project.id }, "-version", 50),
    rows(sr.entities.ProjectPayment, { project_id: project.id }, "-created_date", 200),
    loadSettings(sr),
  ]);
  const summary = financeSummary(project, { acceptedQuote: quotes.find((q) => q.status === "accepted") ?? null, sentQuote: quotes.find((q) => q.status === "sent") ?? null, payments }, settings);
  const cache = financeCache(summary);
  const changed = Object.entries(cache).some(([k, v]) => (project[k] ?? "") !== (v ?? ""));
  return changed ? await sr.entities.Project.update(project.id, cache) : project;
}

function resolveRefs(data, refs) {
  if (typeof data === "string" && data.startsWith("$") && refs[data.slice(1)]) return refs[data.slice(1)];
  if (Array.isArray(data)) return data.map((value) => resolveRefs(value, refs));
  if (data && typeof data === "object") return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, resolveRefs(v, refs)]));
  return data;
}

async function applyOps(sr, ops, command_id) {
  const refs = {};
  for (const op of ops) {
    const entity = sr.entities[op.entity];
    if (op.op === "create") {
      const key = op.key ?? { command_id };
      const found = await rows(entity, key, undefined, 1);
      const data = resolveRefs({ ...op.data, ...(op.key ? {} : { command_id }) }, refs);
      const record = found[0] ?? (await entity.create(data));
      if (op.as) refs[op.as] = record.id;
    } else if (op.op === "update") {
      await entity.update(resolveRefs(op.id, refs), resolveRefs(op.data, refs));
    }
  }
  return refs;
}

// Finishes a command that stopped midway (its events exist, its project patch does not).
export async function reconcileProject(sr, project, events) {
  const latest = [...events].filter((e) => e.details?.journal).sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)))[0];
  if (!latest || !latest.command_id || latest.command_id === project.last_command_id) return project;
  const journal = latest.details.journal;
  if (!journal.patch || !Object.keys(journal.patch).length) return project;
  if (Number(project.state_version ?? 0) !== Number(journal.base_version)) return project;
  const sameCommand = events.filter((e) => e.command_id === latest.command_id);
  const result = await finishCommand(sr, { project, command_id: latest.command_id, events: sameCommand, replay: true });
  return result.project;
}

/* ------------------------------------------------------------------ */
/* Claim links: proving the contact email belongs to the person        */
/* ------------------------------------------------------------------ */

const CLAIM_DAYS = 30;

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Creates a claim for this project and address and returns the raw token (only its hash is
// stored). One claim per command: a retried email reuses nothing and simply carries a new token.
export async function issueClaim(sr, project, { email, purpose = "confirm", command_id = "", created_by = "" }) {
  const token = randomToken();
  await sr.entities.ProjectClaim.create({
    project_id: project.id,
    project_code: project.project_code,
    token_hash: await sha256Hex(token),
    email: lower(email),
    purpose,
    expires_at: addDays(CLAIM_DAYS),
    created_by,
    command_id,
  });
  return token;
}

// The signed-in user follows a claim link. It works only for the address it was sent to, before
// it expires; a link that was already used still opens the project for that same address.
export async function redeemClaim(sr, { token, user, now }) {
  if (!/^[a-f0-9]{64}$/.test(String(token ?? ""))) return { ok: false, code: "invalid", message: "This link isn't valid." };
  const claims = await rows(sr.entities.ProjectClaim, { token_hash: await sha256Hex(token) }, undefined, 1);
  const claim = claims[0];
  if (!claim) return { ok: false, code: "invalid", message: "This link isn't valid. Ask the studio to send a new one." };
  const project = await findProject(sr, { project_id: claim.project_id });
  if (!project) return { ok: false, code: "invalid", message: "This project is no longer available." };
  const email = lower(user?.email);
  if (!email || email !== lower(claim.email) || email !== lower(project.client_email)) {
    return { ok: false, code: "wrong_account", message: "This link was sent to a different email address. Sign in with that address to continue.", sent_to: maskEmail(claim.email) };
  }
  if (claim.used_at) {
    return clientConfirmed(project) ? { ok: true, project_code: project.project_code, already: true } : { ok: false, code: "used", message: "This link was already used." };
  }
  if (new Date(claim.expires_at).getTime() < (now ?? Date.now())) return { ok: false, code: "expired", message: "This link has expired. Ask the studio to send a new one." };
  const at = nowIso(now);
  await sr.entities.ProjectClaim.update(claim.id, { used_at: at, used_by_email: email });
  if (!clientConfirmed(project)) {
    await sr.entities.Project.update(project.id, { client_link_status: "confirmed", client_confirmed_at: at, client_confirmed_via: "claim_link" });
    await sr.entities.ProjectEvent.create({
      project_id: project.id,
      project_code: project.project_code,
      type: "client_email_confirmed",
      from_status: project.status,
      to_status: project.status,
      summary: `Client confirmed ${email} with the emailed link`,
      client_summary: "You confirmed your email. This project is now in your account.",
      visible_to_client: true,
      actor_email: email,
      actor_name: project.client_name,
      actor_role: "client",
      command_id: `claim-${claim.id}`,
      occurred_at: at,
    });
  }
  return { ok: true, project_code: project.project_code };
}

export const maskEmail = (email) => {
  const [user, domain] = String(email ?? "").split("@");
  if (!domain) return "";
  return `${user.slice(0, 2)}${"•".repeat(Math.max(1, Math.min(6, user.length - 2)))}@${domain}`;
};

/* ------------------------------------------------------------------ */
/* Notification deliveries                                             */
/* ------------------------------------------------------------------ */

async function ensureDelivery(sr, { note, project, command_id, event_id, settings, origin }) {
  const recipient = note.audience === "studio" ? lower(settings.studio_email) : lower(note.to || project.client_email);
  const existing = await rows(sr.entities.NotificationDelivery, { command_id, kind: note.kind }, undefined, 1);
  if (existing[0]) return existing[0];
  // A client whose email is not yet confirmed gets a single-use claim link in place of the plain
  // project link: following it (signed in as that address) confirms the project and opens the
  // same page. Nobody else's portal ever shows the project.
  let href = note.cta ? `${origin}${note.cta.path}` : "";
  if (note.audience === "client" && recipient && note.cta && (note.claim || !clientConfirmed(project))) {
    const token = await issueClaim(sr, project, { email: recipient, purpose: note.claim === "invite" ? "invite" : "confirm", command_id, created_by: "workflow" });
    href = `${origin}/projects/claim?t=${token}&next=${encodeURIComponent(note.cta.path)}`;
  }
  const payload = {
    to: recipient,
    subject: note.subject,
    body: renderEmail({ ...note, href }),
  };
  const delivery = await sr.entities.NotificationDelivery.create({
    project_id: project.id,
    project_code: project.project_code,
    event_id: event_id ?? "",
    kind: note.kind,
    audience: note.audience,
    recipient,
    subject: note.subject,
    status: recipient ? "pending" : "failed",
    attempts: 0,
    last_error: recipient ? "" : "No recipient configured",
    payload,
    command_id,
  });
  if (!recipient) return delivery;
  return attemptDelivery(sr, delivery, project);
}

// Resends exactly the stored message. attempts is the count the caller saw: a second tap, or a
// retry someone else already made, returns the current record instead of sending again.
export async function retryDelivery(sr, { id, attempts }) {
  const delivery = await sr.entities.NotificationDelivery.get(id);
  if (!delivery) throw new CommandError(404, "Notification not found");
  if (delivery.status === "sent") return { ok: true, already: true, delivery: deliveryView(delivery) };
  if (attempts !== undefined && Number(attempts) !== Number(delivery.attempts ?? 0)) {
    return { ok: true, already: true, delivery: deliveryView(delivery) };
  }
  if (!delivery.recipient || !delivery.payload) return { ok: false, code: "no_payload", message: "This notification has no stored message to resend." };
  const updated = await attemptDelivery(sr, delivery);
  if (updated.status === "sent" && updated.kind === "inquiry_confirmation_email" && updated.project_id) {
    try {
      await sr.entities.Project.update(updated.project_id, { email_status: "sent" });
    } catch {
      // The project may have been removed; the delivery is still recorded.
    }
  }
  return { ok: updated.status === "sent", delivery: deliveryView(updated), message: updated.status === "sent" ? "" : updated.last_error };
}

// Rendering, the delivery view and one send attempt live in notification-email.server.js, so the
// studio's preview and the delivered message come from the same renderer.

/* ------------------------------------------------------------------ */
/* Google Calendar (Base44 shared connector)                           */
/* ------------------------------------------------------------------ */

async function calendarToken(sr) {
  const connection = await sr.connectors.getConnection("googlecalendar");
  const token = connection?.accessToken ?? connection?.access_token;
  if (!token) throw new Error("Google Calendar is not connected for this app");
  return token;
}

// Creates the calendar event for a scheduled consultation once. The event id is stored, so a
// retry never creates a second invitation.
export async function syncCalendar(sr, consultationId, { project } = {}) {
  const consultation = await sr.entities.Consultation.get(consultationId);
  if (!consultation || consultation.status !== "scheduled") return consultation;
  if (consultation.calendar_event_id) return consultation;
  const target = project ?? (await sr.entities.Project.get(consultation.project_id));
  try {
    const token = await calendarToken(sr);
    const response = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: `ORA consultation — ${target.project_code}`,
          description: `Consultation for ${target.title}.\nProject reference: ${target.project_code}`,
          start: { dateTime: consultation.scheduled_start, timeZone: consultation.timezone || "America/New_York" },
          end: { dateTime: consultation.scheduled_end, timeZone: consultation.timezone || "America/New_York" },
          attendees: [{ email: consultation.attendee_email || lower(target.client_email) }],
          conferenceData: { createRequest: { requestId: `ora-${consultation.id}`, conferenceSolutionKey: { type: "hangoutsMeet" } } },
          reminders: { useDefault: true },
        }),
      },
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body?.error?.message || `Calendar request failed (${response.status})`);
    return await sr.entities.Consultation.update(consultation.id, {
      calendar_event_id: body.id,
      calendar_link: body.htmlLink ?? "",
      meet_link: body.hangoutLink ?? body.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri ?? "",
      calendar_status: "created",
      calendar_error: "",
    });
  } catch (error) {
    return await sr.entities.Consultation.update(consultation.id, {
      calendar_status: "failed",
      calendar_error: String(error?.message ?? error).slice(0, 300),
    });
  }
}

async function cancelCalendar(sr, consultationId) {
  const consultation = await sr.entities.Consultation.get(consultationId);
  if (!consultation?.calendar_event_id || consultation.calendar_status === "cancelled") return;
  try {
    const token = await calendarToken(sr);
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(consultation.calendar_event_id)}?sendUpdates=all`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok && response.status !== 410 && response.status !== 404) throw new Error(`Calendar request failed (${response.status})`);
    await sr.entities.Consultation.update(consultationId, { calendar_status: "cancelled", calendar_error: "" });
  } catch (error) {
    await sr.entities.Consultation.update(consultationId, { calendar_error: `Cancel failed: ${String(error?.message ?? error).slice(0, 260)}` });
  }
}

/* ------------------------------------------------------------------ */
/* Studio workload: every count and queue                              */
/* ------------------------------------------------------------------ */

const projectRef = (p) => ({
  project_id: p.id,
  project_code: p.project_code,
  title: p.title,
  client_name: p.client_name,
  organization_name: p.organization_name || "",
  status: p.status,
  owner_email: p.owner_email || "",
  next_action: p.next_action || "",
  next_action_due: p.next_action_due || "",
  priority: p.priority || "normal",
});

export async function computeWorkload(sr, { now } = {}) {
  const [projectPage, quotes, approvals, files, consultations, deliveries, messages, issues, replies] = await Promise.all([
    sr.entities.Project.list({ sort: "-created_date", limit: 500 }),
    rows(sr.entities.Quote, { status: "sent" }, "-sent_at", 200),
    rows(sr.entities.Approval, { status: "pending", decider: "client" }, "-requested_at", 200),
    rows(sr.entities.ProjectFile, { review_status: { $ne: "reviewed" } }, "-created_date", 300),
    rows(sr.entities.Consultation, { status: { $in: ["required", "proposed", "scheduled"] } }, "-created_date", 200),
    rows(sr.entities.NotificationDelivery, { status: { $in: ["failed", "held"] } }, "-created_date", 200),
    rows(sr.entities.StudioMessage, { status: "new" }, "-created_date", 200),
    rows(sr.entities.ProjectIssue, { status: "open" }, "-created_date", 200),
    rows(sr.entities.EmailReply, { status: "new" }, "-received_at", 200),
  ]);
  // Archived projects leave every queue (they stay findable in the register's archive filter).
  const projects = (Array.isArray(projectPage) ? projectPage : (projectPage?.items ?? [])).filter((p) => !p.archived_at);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const byCode = new Map(projects.map((p) => [p.project_code, p]));
  const open = projects.filter((p) => !isClosed(p.status));
  const dueCutoff = endOfToday(now);
  const t = now ?? Date.now();

  const withProject = (projectId, extra) => {
    const project = byId.get(projectId);
    return project ? { ...projectRef(project), ...extra } : null;
  };

  const queues = {
    new: open.filter((p) => p.status === "inquiry_received").map((p) => ({ ...projectRef(p), id: p.id, at: p.submitted_at || p.created_date, reason: "Awaiting first review" })),
    scope: open.filter((p) => p.status === "scope_review").map((p) => ({ ...projectRef(p), id: p.id, at: p.last_event_at || p.updated_date, reason: p.next_action || "Prepare the quote" })),
    quotes_out: quotes
      .map((q) => withProject(q.project_id, { id: q.id, at: q.sent_at, reason: `Quote v${q.version} · ${formatMoney(q.total, q.currency)}${q.valid_until ? ` · valid until ${q.valid_until}` : ""}`, expired: !!q.valid_until && q.valid_until < today(t), anchor: `quote-${q.id}` }))
      .filter((item) => item && !isClosed(item.status)),
    artwork: files
      .filter((f) => f.uploaded_by_role !== "studio")
      .map((f) => withProject(f.project_id, { id: f.id, at: f.created_date, reason: `${f.file_name} (${f.kind || "file"})`, anchor: `file-${f.id}` }))
      .filter((item) => item && !isClosed(item.status)),
    approvals: approvals
      .map((a) => withProject(a.project_id, { id: a.id, at: a.requested_at, reason: `${a.subject_label || a.kind} · waiting on the client`, anchor: `approval-${a.id}` }))
      .filter((item) => item && !isClosed(item.status)),
    blocked: open.filter((p) => p.status === "on_hold").map((p) => ({ ...projectRef(p), id: p.id, at: p.hold_since, reason: p.hold_reason || "No reason recorded", resolution: p.hold_resolution || "", held_from: p.hold_previous_status || "" })),
    consultation: consultations
      .filter((c) => c.status !== "scheduled" || new Date(c.scheduled_end).getTime() < t)
      .map((c) =>
        withProject(c.project_id, {
          id: c.id,
          at: c.created_date,
          reason: c.status === "required" ? `Propose times${c.requested_by === "client" ? " (client asked)" : ""}: ${c.reason || ""}` : c.status === "proposed" ? "Times proposed, waiting on the client" : "Held: record the outcome",
          consultation_status: c.status,
          anchor: `consultation-${c.id}`,
        }),
      )
      .filter((item) => item && !isClosed(item.status)),
    consultations_upcoming: consultations
      .filter((c) => c.status === "scheduled" && c.scheduled_start && new Date(c.scheduled_start).getTime() >= t && new Date(c.scheduled_start).getTime() <= t + 604800000)
      .sort((a, b) => String(a.scheduled_start).localeCompare(String(b.scheduled_start)))
      .map((c) => withProject(c.project_id, { id: c.id, at: c.scheduled_start, reason: c.calendar_status === "failed" ? "Calendar invitation not created" : "Booked consultation", anchor: `consultation-${c.id}` }))
      .filter((item) => item && !isClosed(item.status)),
    replies: replies.map((r) => ({ ...(byId.get(r.project_id) ? projectRef(byId.get(r.project_id)) : { project_code: r.project_code || "", title: "", client_name: r.from_name || r.from_email }), id: r.id, at: r.received_at || r.created_date, reason: `${r.from_email}${r.sender_matches ? "" : " (unrecognised)"}: ${String(r.subject || r.body_text || "").slice(0, 120)}`, anchor: `reply-${r.id}` })),
    follow_up: open
      .filter((p) => p.next_action_due && new Date(p.next_action_due).getTime() <= dueCutoff)
      .sort((a, b) => String(a.next_action_due).localeCompare(String(b.next_action_due)))
      .map((p) => ({ ...projectRef(p), id: p.id, at: p.next_action_due, reason: p.next_action || "Follow up", overdue: new Date(p.next_action_due).getTime() < t })),
    failed: deliveries.map((d) => ({
      ...(byId.get(d.project_id) ? projectRef(byId.get(d.project_id)) : { project_code: d.project_code || "", title: "", client_name: "" }),
      id: d.id,
      at: d.last_attempt_at || d.created_date,
      reason: `${d.subject || d.kind} → ${d.recipient || "no recipient"}: ${d.last_error || d.status}`,
      delivery: deliveryView(d),
      anchor: `delivery-${d.id}`,
    })),
    messages: messages.map((m) => {
      const project = (m.project_id && byId.get(m.project_id)) || (m.project_code && byCode.get(m.project_code));
      return {
        ...(project ? projectRef(project) : { project_code: m.project_code || "", title: "", client_name: m.name }),
        id: m.id,
        at: m.created_date,
        reason: String(m.message ?? "").slice(0, 160),
        from: `${m.name} <${m.email}>`,
        source: m.source || "website",
        message_id: m.id,
        anchor: `message-${m.id}`,
      };
    }),
    in_production: open.filter((p) => ["production_authorized", "production", "quality_inspection"].includes(p.status)).map((p) => ({ ...projectRef(p), id: p.id, at: p.production_authorized_at || p.last_event_at, reason: statusLabel(p.status) })),
    payments_due: projects
      .filter((p) => p.status !== "cancelled")
      .filter((p) => (p.payment_status === "deposit_due" && p.status !== "on_hold") || (p.payment_status === "deposit_paid" && ["quality_inspection", "delivery"].includes(p.status)) || (p.payment_status === "on_terms" && p.invoice_due_date && p.invoice_due_date < today(t)))
      .map((p) => ({
        ...projectRef(p),
        id: p.id,
        at: p.last_event_at || p.updated_date,
        reason:
          p.payment_status === "deposit_due"
            ? `${p.payment_terms === "full_upfront" ? "Full payment" : "Deposit"} due: ${formatMoney(Math.max(0, money((p.deposit_required ?? 0) - (p.paid_total ?? 0) - (p.credit_total ?? 0))))} of ${formatMoney(p.approved_total)}`
            : p.payment_status === "on_terms"
              ? `Overdue (${PAYMENT_TERMS[p.payment_terms]?.short ?? "terms"}, due ${p.invoice_due_date}): ${formatMoney(p.balance_due)}`
              : `Balance blocking release: ${formatMoney(p.balance_due)}`,
        anchor: "balance",
      })),
    late: open
      .filter((p) => p.status !== "on_hold" && p.confirmed_delivery && new Date(String(p.confirmed_delivery).slice(0, 10) + "T23:59:59Z").getTime() < t + 2 * 86400000)
      .sort((a, b) => String(a.confirmed_delivery).localeCompare(String(b.confirmed_delivery)))
      .map((p) => {
        const overdue = new Date(String(p.confirmed_delivery).slice(0, 10) + "T23:59:59Z").getTime() < t;
        return { ...projectRef(p), id: p.id, at: p.confirmed_delivery, reason: `${overdue ? "Promised date passed" : "Due soon"}: ${String(p.confirmed_delivery).slice(0, 10)} · ${statusLabel(p.status)}`, overdue, anchor: "schedule" };
      }),
    issues: issues
      .map((i) => withProject(i.project_id, { id: i.id, at: i.created_date, reason: `${i.category.replace(/_/g, " ")} · ${String(i.description ?? "").slice(0, 120)}`, anchor: `issue-${i.id}` }))
      .filter(Boolean),
  };

  const counts = Object.fromEntries(Object.keys(QUEUES).map((key) => [key, queues[key].length]));
  return { queues, counts, generated_at: nowIso(now) };
}

/* ------------------------------------------------------------------ */
/* Project views                                                       */
/* ------------------------------------------------------------------ */

async function signedUrl(sr, uri) {
  if (!uri) return "";
  try {
    const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 900 });
    return signed?.signed_url ?? "";
  } catch {
    return "";
  }
}

async function projectHistory(sr, project) {
  const [events, legacy] = await Promise.all([
    rows(sr.entities.ProjectEvent, { project_id: project.id }, "-occurred_at", 300),
    rows(sr.entities.ProjectActivity, { project_id: project.id }, "-created_date", 100),
  ]);
  return { events, legacy };
}

const eventView = (e) => ({
  id: e.id,
  type: e.type,
  summary: e.summary,
  client_summary: e.client_summary,
  visible_to_client: e.visible_to_client === true,
  from_status: e.from_status,
  to_status: e.to_status,
  actor_name: e.actor_name,
  actor_role: e.actor_role,
  subject_type: e.subject_type,
  subject_id: e.subject_id,
  occurred_at: e.occurred_at,
  command_id: e.command_id,
});

const legacyView = (a) => ({
  id: a.id,
  type: a.type,
  summary: a.title + (a.body ? ` — ${a.body}` : ""),
  client_summary: a.title,
  visible_to_client: a.visible_to_client === true,
  actor_name: a.actor_name,
  actor_role: "legacy",
  occurred_at: a.created_date,
  legacy: true,
});

export function allowedCommands(project, actor = "studio") {
  return Object.keys(COMMANDS).filter((name) => (COMMANDS[name].actor === actor || (actor === "client" && COMMANDS[name].clientToo)) && startsFrom(name, project.status));
}

// Everything the studio project page shows, from one load.
export async function studioProjectView(sr, project) {
  const history = await projectHistory(sr, project);
  project = await reconcileProject(sr, project, history.events);
  const [facts, items, tasks, deliveries, notes, assignments, messages, calendar] = await Promise.all([
    loadFacts(sr, project),
    rows(sr.entities.ProjectLineItem, { project_id: project.id }, "sort_order", 60),
    rows(sr.entities.StudioTask, { project_id: project.id }, "-created_date", 60),
    rows(sr.entities.NotificationDelivery, { project_id: project.id }, "-created_date", 100),
    projectNotes(sr, project),
    rows(sr.entities.ProjectAssignment, { project_id: project.id }, undefined, 50),
    rows(sr.entities.StudioMessage, { project_code: project.project_code }, "-created_date", 50),
    projectCalendarRecord(sr, project.id),
  ]);
  const files = await Promise.all(
    facts.files.map(async (f) => ({
      id: f.id,
      file_name: f.file_name,
      file_type: f.file_type,
      kind: f.kind,
      uploaded_by_name: f.uploaded_by_name,
      uploaded_by_role: f.uploaded_by_role || "client",
      visible_to_client: f.uploaded_by_role === "studio" ? f.visible_to_client === true : true,
      review_status: f.review_status || "pending",
      reviewed_by: f.reviewed_by || "",
      reviewed_at: f.reviewed_at || "",
      note: f.note || "",
      created_date: f.created_date,
      url: await signedUrl(sr, f.file_uri),
    })),
  );
  const board = await Promise.all(notes.map(async (n) => ({ ...boardNoteView(n), legacy_code_match: n.project_id !== project.id, imageUrl: await signedUrl(sr, n.image_uri) })));
  const revision = nextRevision(project, facts.rounds);
  const events = [...history.events.map(eventView), ...history.legacy.map(legacyView)].sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)));
  const deliveryViews = deliveries.map(deliveryView);
  const actionRequests = facts.actionRequests.map((action) => ({
    ...action,
    delivery: deliveryViews.find((d) => d.command_id && d.command_id === action.command_id && d.audience === "client") ?? null,
  }));
  return {
    project,
    version: project.state_version ?? 0,
    allowed: allowedCommands(project, "studio"),
    production_gaps: productionGaps(project, facts),
    client_link: { status: clientConfirmed(project) ? "confirmed" : "pending", email: project.client_email || "", phone: project.client_phone || "", confirmed_at: project.client_confirmed_at || "", via: project.client_confirmed_via || "" },
    finance: facts.finance,
    profit: profitability({ project, acceptedQuote: facts.acceptedQuote, payments: facts.payments, costs: facts.costs, supplierOrders: facts.supplierOrders }, facts.settings),
    policy: policyFrom(facts.settings),
    payments: facts.payments,
    costs: facts.costs.filter((c) => c.status !== "removed"),
    supplier_orders: facts.supplierOrders,
    qc_checks: facts.qcChecks,
    fulfillment: facts.fulfillment,
    issues: facts.issues,
    reorder_of: project.reorder_of_code || "",
    revision: { allowance: revisionAllowance(project), used: revision.includedUsed, remaining: revision.remaining, next_number: revision.number },
    quotes: facts.quotes,
    approvals: facts.approvals,
    rounds: facts.rounds,
    consultations: facts.consultations,
    files,
    items,
    tasks,
    deliveries: deliveryViews,
    action_requests: actionRequests,
    timeline: buildCommunicationTimeline({ events, messages, deliveries: deliveryViews }),
    board,
    assignments,
    messages,
    calendar,
    events,
  };
}

// Notes made on this project's board, plus older notes that named the project by code only. Those
// legacy code-matched notes come from the general studio whiteboard (a free-text code field) and
// are shown to the studio only: a typed code is never a decision to share with a client.
async function projectNotes(sr, project) {
  const [byId, byCode] = await Promise.all([
    rows(sr.entities.StudioBoardNote, { project_id: project.id }, "-created_date", 200),
    rows(sr.entities.StudioBoardNote, { project_code: project.project_code }, "-created_date", 200),
  ]);
  const seen = new Set();
  return [...byId, ...byCode.filter((n) => !n.project_id)].filter((n) => !seen.has(n.id) && seen.add(n.id));
}

const boardNoteView = (n) => ({
  id: n.id,
  kind: n.kind,
  title: n.title,
  body: n.body || "",
  visibility: n.visibility || (n.shared ? "client" : "internal"),
  author_name: n.author_name || "",
  author_role: n.author_role || "studio",
  parent_id: n.parent_id || "",
  created_date: n.created_date,
  updated_date: n.updated_date,
});

// What a client may see of their own project: no internal notes, costs, drafts, staff-only
// board notes, other clients' records or studio email addresses.
export async function clientProjectView(sr, project) {
  const history = await projectHistory(sr, project);
  project = await reconcileProject(sr, project, history.events);
  const [facts, items, notes] = await Promise.all([
    loadFacts(sr, project),
    rows(sr.entities.ProjectLineItem, { project_id: project.id }, "sort_order", 60),
    projectNotes(sr, project),
  ]);
  const visibleFiles = facts.files.filter((f) => (f.uploaded_by_role || "client") === "client" || f.visible_to_client === true);
  const files = await Promise.all(
    visibleFiles.map(async (f) => ({
      id: f.id,
      file_name: f.file_name,
      kind: f.kind,
      from: (f.uploaded_by_role || "client") === "client" ? "you" : "studio",
      review_status: (f.uploaded_by_role || "client") === "client" ? f.review_status || "pending" : "",
      note: f.note || "",
      created_date: f.created_date,
      url: await signedUrl(sr, f.file_uri),
    })),
  );
  const quotes = facts.quotes
    .filter((q) => ["sent", "accepted", "changes_requested", "declined"].includes(q.status))
    .map((q) => ({
      id: q.id,
      version: q.version,
      status: q.status,
      currency: q.currency || "USD",
      line_items: (q.line_items ?? []).map((l) => ({ description: l.description, quantity: l.quantity, pricing: l.pricing || "unit", unit_price: l.unit_price, amount: l.amount })),
      payment_terms: q.payment_terms || "deposit",
      payment_terms_label: PAYMENT_TERMS[q.payment_terms || "deposit"]?.label ?? "",
      subtotal: q.subtotal,
      discount: q.discount,
      shipping: q.shipping,
      tax: q.tax,
      total: q.total,
      deposit_percent: q.deposit_percent,
      deposit_amount: q.deposit_amount,
      valid_until: q.valid_until,
      lead_time: q.lead_time,
      terms: q.terms,
      client_message: q.client_message,
      sent_at: q.sent_at,
      responded_at: q.responded_at,
      response: q.response,
      response_note: q.response_note,
    }));
  const approvals = facts.approvals
    .filter((a) => a.status !== "superseded" && a.status !== "cancelled")
    .map((a) => ({
      id: a.id,
      kind: a.kind,
      status: a.status,
      subject_id: a.kind === "quote" ? a.subject_id : "",
      subject_label: a.subject_label,
      file_ids: a.file_ids ?? [],
      request_note: a.request_note,
      requested_at: a.requested_at,
      decided_at: a.decided_at,
      decision_note: a.decision_note,
      decided_by: a.decider === "client" ? "you" : "studio",
    }));
  const consultations = facts.consultations
    .filter((c) => c.status !== "required" || c.requested_by === "client")
    .map((c) => ({
      id: c.id,
      status: c.status,
      duration_minutes: c.duration_minutes,
      timezone: c.timezone,
      proposed_slots: c.status === "proposed" ? (c.proposed_slots ?? []).filter((s) => new Date(s.start).getTime() > Date.now()) : [],
      scheduled_start: c.scheduled_start,
      scheduled_end: c.scheduled_end,
      meet_link: c.status === "scheduled" ? c.meet_link || "" : "",
      calendar_ready: c.calendar_status === "created",
    }));
  const board = await Promise.all(
    notes
      .filter((n) => n.project_id === project.id && n.visibility === "client" && !n.removed_at)
      .map(async (n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body || "",
        author: n.author_role === "client" ? "you" : "studio",
        parent_id: n.parent_id || "",
        created_date: n.created_date,
        updated_date: n.updated_date,
        imageUrl: await signedUrl(sr, n.image_uri),
      })),
  );
  const events = [
    ...history.events.filter((e) => e.visible_to_client === true).map((e) => ({ id: e.id, type: e.type, summary: e.client_summary || e.summary, by: e.actor_role === "client" ? "you" : "studio", occurred_at: e.occurred_at })),
    ...history.legacy.filter((a) => a.visible_to_client === true).map((a) => ({ id: a.id, type: a.type, summary: a.title, body: a.type === "submission" ? "" : a.body, by: a.type === "submission" ? "you" : "studio", occurred_at: a.created_date })),
  ].sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at)));

  const pendingQuote = quotes.find((q) => q.status === "sent") ?? null;
  const pendingArtwork = approvals.find((a) => (a.kind === "artwork" || a.kind === "revision") && a.status === "pending") ?? null;
  const proposedConsultation = consultations.find((c) => c.status === "proposed" && c.proposed_slots.length) ?? null;
  const revision = nextRevision(project, facts.rounds);
  const finance = clientFinance(facts.finance, project);
  const f = facts.fulfillment;
  const fulfillment = f
    ? {
        method: f.method,
        status: f.status,
        carrier: f.carrier || "",
        tracking_number: f.tracking_number || "",
        tracking_url: f.tracking_url || "",
        shipped_at: f.shipped_at || "",
        pickup_start: f.pickup_start || "",
        pickup_end: f.pickup_end || "",
        pickup_location: f.pickup_location || "",
        delivered_at: f.delivered_at || "",
        confirmed_by: f.confirmed_by === "client" ? "you" : f.confirmed_by ? "studio" : "",
      }
    : null;
  const replaceFiles = facts.files.filter((x) => (x.uploaded_by_role || "client") === "client" && x.review_status === "reviewed" && x.note);
  const payments = facts.payments
    .filter((x) => x.status !== "voided")
    .map((x) => ({ id: x.id, kind: x.kind, amount: x.amount, method: PAYMENT_METHODS[x.method] ?? "", date: x.received_at || String(x.created_date).slice(0, 10) }));
  const issues = facts.issues
    .filter((i) => i.reported_by_role === "client")
    .map((i) => ({ id: i.id, category: i.category, description: i.description, status: i.status, resolution: i.resolution || "", created_date: i.created_date, resolved_at: i.resolved_at || "" }));
  return {
    project: {
      id: project.id,
      project_code: project.project_code,
      title: project.title,
      status: project.status,
      status_label: statusLabel(project.status),
      client_name: project.client_name,
      organization_name: project.organization_name || "",
      target_date: project.target_date || "",
      quantity_range: project.quantity_range || "",
      quantity_label: quantityLabel(project),
      order_type: project.order_type || "",
      decoration_methods: project.decoration_methods ?? [],
      garment_categories: project.garment_categories ?? [],
      submitted_at: project.submitted_at || project.created_date,
      confirmed_delivery: project.confirmed_delivery || "",
      brief: project.client_summary || "",
    },
    stage: clientStage(project, { pendingQuote, pendingArtwork, proposedConsultation, finance, fulfillment, replaceFiles }),
    finance,
    payments,
    fulfillment,
    delivery: {
      method: project.fulfilment_method || "",
      promised_date: project.confirmed_delivery ? String(project.confirmed_delivery).slice(0, 10) : "",
      requested_date: project.target_date || "",
      ship_to: project.fulfilment_method === "shipping" ? project.ship_to || null : null,
    },
    issues,
    can_report_issue: ["production", "quality_inspection", "delivery", "completed"].includes(project.status),
    can_reorder: project.status === "completed",
    reorder_of: project.reorder_of_code || "",
    stages: CLIENT_STAGES.map(({ key, label, copy }) => ({ key, label, copy })),
    revision: { allowance: revisionAllowance(project), used: revision.includedUsed, remaining: revision.remaining, next_number: revision.number, next_included: revision.included },
    items: items.map((i) => ({ id: i.id, garment_category: i.garment_category, quantity: i.quantity })),
    quotes,
    approvals,
    rounds: facts.rounds.map((r) => ({ id: r.id, number: r.number, status: r.status, included: r.included !== false, request_note: r.request_note, requested_at: r.requested_at, delivered_at: r.delivered_at })),
    consultations,
    files,
    board,
    events,
  };
}

export const clientProjectSummary = (project) => ({
  id: project.id,
  project_code: project.project_code,
  title: project.title,
  status: project.status,
  status_label: statusLabel(project.status),
  organization_name: project.organization_name || "",
  target_date: project.target_date || "",
  quantity_range: project.quantity_range || "",
  quantity_label: quantityLabel(project),
  garment_categories: project.garment_categories ?? [],
  submitted_at: project.submitted_at || project.created_date,
  confirmed_delivery: project.confirmed_delivery || "",
  payment_status: project.payment_status || "",
  balance_due: project.balance_due ?? 0,
  archived: !!project.archived_at,
});

export function quantityLabel(project) {
  const n = Number(project?.quantity_exact);
  if (Number.isFinite(n) && n > 0) return `${n} piece${n === 1 ? "" : "s"}`;
  if (project?.quantity_undecided) return "Not sure yet";
  return project?.quantity_range || "";
}

// Assigns a team member to a project once. The SDK's filter() returns an array without page options
// and a page with them; the original code read `.items` off the array, never found the existing row
// and created a duplicate on every repeat. rows() handles both shapes.
export async function ensureAssignment(sr, project, { email, name = "", by = "" }) {
  const address = String(email ?? "").trim().toLowerCase();
  const found = await rows(sr.entities.ProjectAssignment, { project_id: project.id, email: address }, undefined, 5);
  if (found.length) return { assignment: found[0], existing: true };
  const assignment = await sr.entities.ProjectAssignment.create({
    project_id: project.id,
    project_code: project.project_code,
    email: address,
    name,
    assigned_by: by,
  });
  return { assignment, existing: false };
}

// A new project from a completed one: the same garments, decoration, delivery preference and the
// approved artwork, at today's pricing (it starts at "inquiry received" and is quoted afresh).
// The caller has already checked who may reorder (the studio, or the project's confirmed owner).
export async function reorderProject(sr, { source, user, studio, data, origin = "", now = Date.now() }) {
  if (source.status !== "completed") return { ok: false, code: "invalid_state", message: "Only a completed project can be reordered." };
  const existing = await rows(sr.entities.Project, { idempotency_key: `reorder-${data.command_id}` }, undefined, 1);
  if (existing[0]) return { ok: true, replayed: true, project_code: existing[0].project_code };

  const settings = await loadSettings(sr);
  const at = new Date(now).toISOString();
  const code = await nextProjectCode(sr);
  const by = String(user.email ?? "").toLowerCase();
  const qty = data.quantity ?? (Number(source.quantity_exact) || null);
  const project = await sr.entities.Project.create({
    project_code: code,
    title: source.title.startsWith("Reorder · ") ? source.title : `Reorder · ${source.title}`.slice(0, 160),
    purpose: "reorder",
    involvement: source.involvement || "decided",
    status: "inquiry_received",
    priority: "normal",
    organization_id: source.organization_id || "",
    organization_name: source.organization_name || "",
    order_type: source.order_type || (source.organization_name ? "organization" : "individual"),
    client_name: source.client_name,
    client_email: source.client_email || "",
    client_phone: source.client_phone || "",
    preferred_contact: source.preferred_contact || "",
    client_link_status: clientConfirmed(source) ? "confirmed" : "pending",
    client_confirmed_at: clientConfirmed(source) ? at : "",
    client_confirmed_via: clientConfirmed(source) ? "reorder_of_confirmed_project" : "",
    garment_categories: source.garment_categories ?? [],
    decoration_methods: source.decoration_methods ?? [],
    quantity_exact: qty,
    quantity_undecided: !qty,
    quantity_range: qty ? quantityLabel({ quantity_exact: qty }) : source.quantity_range || "",
    fulfilment_method: source.fulfilment_method || "undecided",
    ship_to: source.ship_to || null,
    target_date: data.requested_date || null,
    description: data.note || "",
    artwork_status: "Approved artwork from the previous order",
    client_summary: [
      `Reorder of ${source.project_code}`,
      `Garments — ${(source.garment_categories ?? []).join(", ") || "as before"}`,
      `Quantity — ${qty ? `${qty} pieces` : "to confirm"}`,
      (source.decoration_methods ?? []).length ? `Decoration — ${source.decoration_methods.join(", ")}` : "",
      data.requested_date ? `Requested date — ${data.requested_date}` : "",
      data.note ? `Notes — ${data.note}` : "",
      "Pricing and garment availability to be reconfirmed by the studio.",
    ].filter(Boolean).join("\n"),
    reorder_of_project_id: source.id,
    reorder_of_code: source.project_code,
    reorder_reference: source.project_code,
    owner_email: settings.default_owner_email || settings.studio_email || "",
    next_action: "Confirm current pricing and availability for the reorder",
    next_action_due: new Date(now + 86400000).toISOString(),
    submitted_at: at,
    email_status: "pending",
    idempotency_key: `reorder-${data.command_id}`,
    state_version: 0,
  });
  // Line items and the approved artwork travel with the reorder.
  const [items, files, approvals] = await Promise.all([
    rows(sr.entities.ProjectLineItem, { project_id: source.id }, "sort_order", 60),
    rows(sr.entities.ProjectFile, { project_id: source.id }, "-created_date", 100),
    rows(sr.entities.Approval, { project_id: source.id, status: "approved" }, "-decided_at", 50),
  ]);
  if (items.length) {
    await sr.entities.ProjectLineItem.bulkCreate(items.map((i, n) => ({ project_id: project.id, project_code: code, garment_category: i.garment_category, quantity: qty ? String(qty) : i.quantity, notes: i.notes || "", sort_order: n })));
  }
  const approvedIds = new Set(approvals.filter((a) => ["artwork", "revision"].includes(a.kind)).flatMap((a) => a.file_ids ?? []));
  const carry = files.filter((f) => approvedIds.has(f.id));
  if (carry.length) {
    await sr.entities.ProjectFile.bulkCreate(
      carry.map((f) => ({ project_id: project.id, project_code: code, file_uri: f.file_uri, file_name: f.file_name, file_type: f.file_type, kind: f.kind || "proof", uploaded_by_name: "ORA studio", uploaded_by_role: "studio", visible_to_client: true, review_status: "reviewed", note: `Approved artwork from ${source.project_code}` })),
    );
  }
  const actorRole = studio ? "studio" : "client";
  for (const [target, summary, clientText] of [
    [project, `Reorder of ${source.project_code} started by the ${actorRole}${qty ? ` (${qty} pieces)` : ""}`, `Reorder of ${source.project_code} received. The studio will confirm current pricing and availability.`],
    [source, `Reordered as ${code}`, `You reordered this project as ${code}.`],
  ]) {
    await sr.entities.ProjectEvent.create({
      project_id: target.id,
      project_code: target.project_code,
      type: target.id === project.id ? "reorder_created" : "reordered",
      from_status: target.status,
      to_status: target.status,
      summary,
      client_summary: clientText,
      visible_to_client: true,
      actor_email: by,
      actor_name: studio ? user.full_name || "ORA studio" : source.client_name,
      actor_role: actorRole,
      command_id: `${data.command_id}-${target.id === project.id ? "new" : "source"}`,
      subject_type: "Project",
      subject_id: target.id === project.id ? source.id : project.id,
      occurred_at: at,
    });
  }
  await sr.entities.StudioTask.create({
    project_id: project.id,
    project_code: code,
    title: `Reorder — confirm pricing and availability (${source.project_code})`,
    notes: `${qty ? `${qty} pieces. ` : ""}${data.note || ""}`.trim(),
    assignee_email: settings.default_owner_email || settings.studio_email || "",
    due_date: new Date(now + 86400000).toISOString(),
    priority: "high",
    status: "open",
  });
  if (!studio) {
    await sendAndLog(sr, {
      to: settings.studio_email,
      subject: `Reorder requested — ${code}`,
      body: `${source.client_name} asked to reorder ${source.project_code}${qty ? ` (${qty} pieces)` : ""}. Open: ${origin}/studio/projects/${code}?tab=overview`,
      event: "studio_reorder_alert",
      project,
      audience: "studio",
    });
  }
  return { ok: true, project_code: code };
}