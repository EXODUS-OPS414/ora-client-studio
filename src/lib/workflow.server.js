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
} from "@/lib/workflow-model";
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { loadSettings, resolveOrigin, logAutomation, emailFirstName, emailProjectTitle } from "@/lib/studio-core.server";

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

export const isOwner = (user, project) => !!user?.email && lower(project?.client_email) === lower(user.email);

/* ------------------------------------------------------------------ */
/* Facts: the related records a rule or a view needs                  */
/* ------------------------------------------------------------------ */

export async function loadFacts(sr, project) {
  const project_id = project.id;
  const [quotes, approvals, rounds, consultations, files] = await Promise.all([
    rows(sr.entities.Quote, { project_id }, "-version", 50),
    rows(sr.entities.Approval, { project_id }, "-created_date", 100),
    rows(sr.entities.RevisionRound, { project_id }, "number", 50),
    rows(sr.entities.Consultation, { project_id }, "-created_date", 30),
    rows(sr.entities.ProjectFile, { project_id }, "-created_date", 100),
  ]);
  const artworkApprovals = approvals.filter((a) => a.kind === "artwork" || a.kind === "revision");
  const latestArtworkApproval = artworkApprovals.find((a) => !["superseded", "cancelled"].includes(a.status)) ?? null;
  return {
    quotes,
    approvals,
    rounds,
    consultations,
    files,
    acceptedQuote: quotes.find((q) => q.status === "accepted") ?? null,
    sentQuote: quotes.find((q) => q.status === "sent") ?? null,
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
      const totals = quoteTotals(quote);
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
          ...(totals.deposit_amount ? [["Deposit", `${formatMoney(totals.deposit_amount, quote.currency)} (${totals.deposit_percent}%)`]] : []),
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
      plan.patch = {
        ...transition,
        payment_note: clip(input.payment_note, 1000),
        payment_recorded_at: at,
        next_action: "Start creative development",
        next_action_due: addDays(2, now),
      };
      event("payment_recorded", `Payment recorded: ${clip(input.payment_note, 300)}`, {
        client_summary: "Payment arrangements are confirmed.",
        visible_to_client: true,
        details: { amount: input.amount ?? null },
      });
      plan.notify.push({
        audience: "client",
        kind: "payment_recorded",
        subject: `Payment confirmed — ${code}`,
        heading: "Payment confirmed.",
        intro: `Thank you. Payment arrangements for ${emailProjectTitle(project.title)} are confirmed and creative development is next.`,
        rows: [["Project reference", code]],
        cta: { label: "Open your project", path: `/projects/${code}` },
      });
      break;
    }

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
      plan.patch = { ...transition, next_action: clip(input.next_action, 300) || `Move to ${statusLabel(to)}`, next_action_due: input.next_action_due || addDays(3, now) };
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
      const visible = input.visible_to_client === true;
      event(visible ? "studio_update" : "internal_note", clip(input.message, 2000), {
        client_summary: visible ? clip(input.message, 2000) : "",
        visible_to_client: visible,
      });
      if (visible && input.send_email) {
        plan.notify.push({
          audience: "client",
          kind: "studio_update",
          subject: `An update on your project — ${code}`,
          heading: "An update from the studio.",
          intro: `About ${emailProjectTitle(project.title)}:`,
          rows: [["Project reference", code]],
          body: clip(input.message, 2000),
          cta: { label: "Open your project", path: `/projects/${code}?tab=messages` },
        });
      }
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
      plan.patch =
        response === "approved"
          ? { ...transition, next_action: "Record payment / deposit", next_action_due: addDays(2, now) }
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

function studioAlert(project, kind, subject, body, tab) {
  return {
    audience: "studio",
    kind,
    subject,
    heading: subject,
    intro: `${project.title} · ${project.client_name}`,
    rows: [["Project", project.project_code], ["Status", statusLabel(project.status)]],
    body,
    cta: { label: "Open in the studio", path: `/studio/projects/${project.project_code}?tab=${tab}` },
    eyebrow: "ORA COLLECTIVE STUDIOS · STUDIO ALERT",
  };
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
/* Notification deliveries                                             */
/* ------------------------------------------------------------------ */

async function ensureDelivery(sr, { note, project, command_id, event_id, settings, origin }) {
  const recipient = note.audience === "studio" ? lower(settings.studio_email) : lower(project.client_email);
  const existing = await rows(sr.entities.NotificationDelivery, { command_id, kind: note.kind }, undefined, 1);
  if (existing[0]) return existing[0];
  const payload = {
    to: recipient,
    subject: note.subject,
    body: renderEmail({ ...note, href: note.cta ? `${origin}${note.cta.path}` : "" }),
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

async function attemptDelivery(sr, delivery, project) {
  const at = new Date().toISOString();
  let status = "sent";
  let error = "";
  try {
    const result = await sr.integrations.Core.SendEmail(delivery.payload);
    if (result && result.success === false) {
      status = "failed";
      error = result.message || result.reason || "Email refused by provider";
    }
  } catch (err) {
    status = "failed";
    error = String(err?.message ?? err).slice(0, 300);
  }
  const updated = await sr.entities.NotificationDelivery.update(delivery.id, {
    status,
    attempts: Number(delivery.attempts ?? 0) + 1,
    last_attempt_at: at,
    last_error: error,
    ...(status === "sent" ? { sent_at: at } : {}),
  });
  try {
    await logAutomation(sr, {
      event: `${delivery.kind}_email`,
      status: status === "sent" ? "success" : "failed",
      message: status === "sent" ? "Handed to email provider" : error,
      project: project ?? { id: delivery.project_id, project_code: delivery.project_code },
      recipient: delivery.recipient,
    });
  } catch {
    // The delivery record is the source of truth; the log is a convenience.
  }
  return { ...delivery, ...updated };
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

export const deliveryView = (d) => ({
  id: d.id,
  project_id: d.project_id,
  project_code: d.project_code,
  kind: d.kind,
  audience: d.audience,
  recipient: d.recipient,
  subject: d.subject,
  status: d.status,
  attempts: d.attempts ?? 0,
  last_error: d.last_error ?? "",
  last_attempt_at: d.last_attempt_at ?? "",
  sent_at: d.sent_at ?? "",
  created_date: d.created_date,
  retryable: d.status !== "sent" && !!d.payload,
});

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// The layout of the studio's MJML templates (base44/emails), rendered as plain table HTML so
// workflow emails need no new template files. Every dynamic value is escaped.
export function renderEmail({ eyebrow, heading, intro, rows: lines = [], body, href, cta }) {
  const paragraphs = String(body ?? "")
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#252525">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const table = lines
    .map(([label, value]) => `<tr><td style="padding:6px 0;font-size:13px;color:#666055;width:150px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;font-size:13px;color:#252525">${escapeHtml(value)}</td></tr>`)
    .join("");
  const button = href && cta
    ? `<tr><td style="padding:26px 36px 34px;background:#ffffff"><a href="${escapeHtml(href)}" style="display:inline-block;background:#252525;color:#F2EBDD;text-decoration:none;font-weight:600;font-size:14px;padding:14px 26px">${escapeHtml(cta.label)}</a></td></tr>`
    : "";
  const top = eyebrow
    ? `<td style="background:#252525;padding:24px 36px;color:#F2EBDD;font-size:9px;letter-spacing:3px">${escapeHtml(eyebrow)}</td>`
    : `<td style="background:#252525;padding:28px 36px"><div style="color:#F2EBDD;font-family:Georgia,'Times New Roman',serif;font-size:24px;letter-spacing:3px">ORA</div><div style="color:#F2EBDD;font-size:9px;letter-spacing:3px;padding-top:6px">COLLECTIVE STUDIOS</div></td>`;
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F2EBDD;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2EBDD"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr>${top}</tr>
<tr><td style="background:#ffffff;padding:36px 36px 8px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#252525">${escapeHtml(heading)}</div>${intro ? `<p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:#666055">${escapeHtml(intro)}</p>` : ""}</td></tr>
${table ? `<tr><td style="background:#ffffff;padding:18px 36px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #E2D9C8;padding-top:8px">${table}</table></td></tr>` : ""}
${paragraphs ? `<tr><td style="background:#ffffff;padding:18px 36px 0">${paragraphs}</td></tr>` : ""}
${button || `<tr><td style="background:#ffffff;padding:0 36px 30px"></td></tr>`}
<tr><td style="padding:18px 36px 24px;font-size:11px;color:#666055">ORA Collective Studios · Reply to this email or use your project page to reach the studio.</td></tr>
</table></td></tr></table></body></html>`;
}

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
  const [projectPage, quotes, approvals, files, consultations, deliveries, messages] = await Promise.all([
    sr.entities.Project.list({ sort: "-created_date", limit: 500 }),
    rows(sr.entities.Quote, { status: "sent" }, "-sent_at", 200),
    rows(sr.entities.Approval, { status: "pending", decider: "client" }, "-requested_at", 200),
    rows(sr.entities.ProjectFile, { review_status: { $ne: "reviewed" } }, "-created_date", 300),
    rows(sr.entities.Consultation, { status: { $in: ["required", "proposed", "scheduled"] } }, "-created_date", 200),
    rows(sr.entities.NotificationDelivery, { status: { $in: ["failed", "held"] } }, "-created_date", 200),
    rows(sr.entities.StudioMessage, { status: "new" }, "-created_date", 200),
  ]);
  const projects = Array.isArray(projectPage) ? projectPage : (projectPage?.items ?? []);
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
  const [facts, items, tasks, deliveries, notes, assignments, messages] = await Promise.all([
    loadFacts(sr, project),
    rows(sr.entities.ProjectLineItem, { project_id: project.id }, "sort_order", 60),
    rows(sr.entities.StudioTask, { project_id: project.id }, "-created_date", 60),
    rows(sr.entities.NotificationDelivery, { project_id: project.id }, "-created_date", 100),
    projectNotes(sr, project),
    rows(sr.entities.ProjectAssignment, { project_id: project.id }, undefined, 50),
    rows(sr.entities.StudioMessage, { project_code: project.project_code }, "-created_date", 50),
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
  const board = await Promise.all(notes.map(async (n) => ({ ...boardNoteView(n), imageUrl: await signedUrl(sr, n.image_uri) })));
  const revision = nextRevision(project, facts.rounds);
  return {
    project,
    version: project.state_version ?? 0,
    allowed: allowedCommands(project, "studio"),
    production_gaps: productionGaps(project, facts),
    revision: { allowance: revisionAllowance(project), used: revision.includedUsed, remaining: revision.remaining, next_number: revision.number },
    quotes: facts.quotes,
    approvals: facts.approvals,
    rounds: facts.rounds,
    consultations: facts.consultations,
    files,
    items,
    tasks,
    deliveries: deliveries.map(deliveryView),
    board,
    assignments,
    messages,
    events: [...history.events.map(eventView), ...history.legacy.map(legacyView)].sort((a, b) => String(b.occurred_at).localeCompare(String(a.occurred_at))),
  };
}

// Notes made on this project's board, plus older notes that named the project by code only.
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
      line_items: (q.line_items ?? []).map((l) => ({ description: l.description, quantity: l.quantity, unit_price: l.unit_price, amount: l.amount })),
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
      .filter((n) => (n.visibility || (n.shared ? "client" : "internal")) === "client")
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
      garment_categories: project.garment_categories ?? [],
      submitted_at: project.submitted_at || project.created_date,
      confirmed_delivery: project.confirmed_delivery || "",
      brief: project.client_summary || "",
    },
    stage: clientStage(project, { pendingQuote, pendingArtwork, proposedConsultation }),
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
  garment_categories: project.garment_categories ?? [],
  submitted_at: project.submitted_at || project.created_date,
  confirmed_delivery: project.confirmed_delivery || "",
});
