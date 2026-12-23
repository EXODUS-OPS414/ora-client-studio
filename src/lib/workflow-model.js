// The project workflow, as data. Pure and isomorphic: the server enforces it, the studio and the
// client portal read it to show only the actions a project's state allows. Nothing here talks to
// Base44; workflow.server.js applies these rules inside idempotent commands.
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { COST_CATEGORY_KEYS, PAYMENT_METHOD_KEYS, PAYMENT_TERM_KEYS, isNetTerms, money, policyFrom, projectedMargin, quoteTotals, termsException } from "@/lib/finance-model";
export { quoteTotals, formatMoney } from "@/lib/finance-model";

export const CLOSED_STATUSES = ["completed", "cancelled"];
export const PRODUCTION_STATUSES = ["production_authorized", "production", "quality_inspection"];
export const PRODUCTION_SEQUENCE = ["production_authorized", "production", "quality_inspection", "delivery", "completed"];
export const isClosed = (status) => CLOSED_STATUSES.includes(status);
export const isActive = (status) => !isClosed(status) && status !== "on_hold";

export const DEFAULT_REVISION_ALLOWANCE = 2;
export const revisionAllowance = (project) =>
  Number.isFinite(Number(project?.revision_allowance)) && project?.revision_allowance !== null && project?.revision_allowance !== ""
    ? Number(project.revision_allowance)
    : DEFAULT_REVISION_ALLOWANCE;

/* ------------------------------------------------------------------ */
/* Commands                                                            */
/* ------------------------------------------------------------------ */

// from: statuses the command may start from ("*active" = any open status that is not on hold,
// "*open" = any status that is not completed or cancelled). to: the resulting status (null keeps
// it; "@resume" returns to the status held before the hold; "@next" is the next production step).
// versioned: the caller must send the project version it saw, so a stale screen cannot overwrite
// someone else's change. Commands on a subject with its own state (a quote, an approval) are
// guarded by that subject instead, so a studio note does not invalidate a client's response.
export const COMMANDS = {
  review_inquiry: {
    actor: "studio",
    label: "Record review outcome",
    from: ["inquiry_received"],
    to: "scope_review",
    versioned: true,
    requires: ["outcome", "next_action", "next_action_due"],
  },
  send_quote: {
    actor: "studio",
    label: "Send quote",
    from: ["scope_review", "quote_issued"],
    to: "quote_issued",
    versioned: true,
    requires: ["quote_id"],
  },
  withdraw_quote: {
    actor: "studio",
    label: "Withdraw quote",
    from: ["quote_issued"],
    to: "scope_review",
    versioned: true,
    requires: ["quote_id", "reason", "next_action"],
  },
  record_payment: {
    actor: "studio",
    label: "Record payment",
    from: ["*any"],
    to: "@payment",
    versioned: true,
    requires: ["amount", "method", "reference"],
  },
  void_payment: {
    actor: "studio",
    label: "Void a ledger entry",
    from: ["*any"],
    to: null,
    versioned: true,
    requires: ["payment_id", "reason"],
  },
  record_refund: {
    actor: "studio",
    label: "Record refund",
    from: ["*any"],
    to: null,
    versioned: true,
    requires: ["amount", "method", "reference", "reason"],
  },
  record_credit: {
    actor: "studio",
    label: "Apply credit",
    from: ["*open"],
    to: null,
    versioned: true,
    requires: ["amount", "reason"],
  },
  set_payment_terms: {
    actor: "studio",
    label: "Change payment terms",
    from: ["*open"],
    to: "@payment",
    versioned: true,
    requires: ["terms", "reason"],
  },
  start_creative: {
    actor: "studio",
    label: "Start creative development",
    from: ["payment_satisfied"],
    to: "creative_development",
    versioned: true,
    requires: ["next_action", "next_action_due"],
  },
  request_artwork_approval: {
    actor: "studio",
    label: "Send artwork for approval",
    from: ["payment_satisfied", "creative_development"],
    to: "client_approval",
    versioned: true,
    requires: ["file_ids"],
  },
  authorize_production: {
    actor: "studio",
    label: "Authorize production",
    from: ["client_approval"],
    to: "production_authorized",
    versioned: true,
    requires: [],
  },
  advance_production: {
    actor: "studio",
    label: "Advance production",
    from: ["production_authorized", "production", "quality_inspection", "delivery"],
    to: "@next",
    versioned: true,
    requires: [],
  },
  hold_project: {
    actor: "studio",
    label: "Put on hold",
    from: ["*active"],
    to: "on_hold",
    versioned: true,
    requires: ["reason", "resolution", "next_action_due"],
  },
  resume_project: {
    actor: "studio",
    label: "Resume project",
    from: ["on_hold"],
    to: "@resume",
    versioned: true,
    requires: ["note", "next_action", "next_action_due"],
  },
  cancel_project: {
    actor: "studio",
    label: "Cancel project",
    from: ["*open"],
    to: "cancelled",
    versioned: true,
    requires: ["reason"],
  },
  set_next_action: {
    actor: "studio",
    label: "Set next action",
    from: ["*open"],
    to: null,
    versioned: true,
    requires: ["next_action", "next_action_due"],
  },
  set_revision_allowance: {
    actor: "studio",
    label: "Change included revisions",
    from: ["*open"],
    to: null,
    versioned: true,
    requires: ["allowance", "reason"],
  },
  confirm_client_email: {
    actor: "studio",
    label: "Confirm client email",
    from: ["*any"],
    to: null,
    versioned: true,
    requires: ["reason"],
  },
  send_portal_invite: {
    actor: "studio",
    label: "Send portal invitation",
    from: ["*any"],
    to: null,
    versioned: true,
    requires: [],
  },
  set_schedule: {
    actor: "studio",
    label: "Dates and delivery method",
    from: ["*open"],
    to: null,
    versioned: true,
    requires: [],
  },
  record_delay: {
    actor: "studio",
    label: "Record a delay",
    from: ["*active", "on_hold"],
    to: null,
    versioned: true,
    requires: ["promised_date", "reason", "client_message"],
  },
  save_supplier_order: {
    actor: "studio",
    label: "Save supplier order",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["role", "supplier_name", "status"],
  },
  record_cost: {
    actor: "studio",
    label: "Record cost",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["category", "amount", "description"],
  },
  remove_cost: {
    actor: "studio",
    label: "Remove cost",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["cost_id", "reason"],
  },
  set_margin_exception: {
    actor: "studio",
    label: "Explain margin exception",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["reason"],
  },
  record_qc: {
    actor: "studio",
    label: "Record quality inspection",
    from: ["quality_inspection"],
    to: "@qc",
    versioned: true,
    requires: ["result", "checklist"],
  },
  mark_packed: {
    actor: "studio",
    label: "Mark packed",
    from: ["delivery"],
    to: null,
    versioned: true,
    requires: [],
  },
  record_shipment: {
    actor: "studio",
    label: "Record shipment",
    from: ["delivery"],
    to: null,
    versioned: true,
    requires: ["carrier", "tracking_number"],
  },
  schedule_pickup: {
    actor: "studio",
    label: "Schedule pickup",
    from: ["delivery"],
    to: null,
    versioned: true,
    requires: ["pickup_start", "pickup_location"],
  },
  record_delivery: {
    actor: "studio",
    label: "Record delivery",
    from: ["delivery"],
    to: "completed",
    versioned: true,
    requires: ["note"],
  },
  report_issue: {
    actor: "studio",
    clientToo: true,
    label: "Report an issue",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["category", "description"],
  },
  resolve_issue: {
    actor: "studio",
    label: "Resolve issue",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["issue_id", "resolution"],
  },
  archive_project: {
    actor: "studio",
    label: "Archive project",
    from: ["completed", "cancelled"],
    to: null,
    versioned: true,
    requires: [],
  },
  unarchive_project: {
    actor: "studio",
    label: "Restore from archive",
    from: ["completed", "cancelled"],
    to: null,
    versioned: true,
    requires: [],
  },
  post_update: {
    actor: "studio",
    label: "Send client update",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["message"],
  },
  // The studio's three separate communication actions. An internal note can never notify the
  // client; a client action request is recorded as outstanding until someone closes it.
  internal_note: {
    actor: "studio",
    label: "Add internal note",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["message"],
  },
  request_client_action: {
    actor: "studio",
    label: "Request client action",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["request"],
  },
  resolve_client_action: {
    actor: "studio",
    label: "Mark action resolved",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["action_id", "resolution"],
  },
  cancel_client_action: {
    actor: "studio",
    label: "Cancel action request",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["action_id", "reason"],
  },
  log_phone_follow_up: {
    actor: "studio",
    label: "Log phone follow-up",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["occurred_at", "outcome"],
  },
  review_file: {
    actor: "studio",
    label: "Review file",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["file_id", "outcome"],
  },
  add_files: {
    actor: "studio",
    clientToo: true, // a client may add their own files to their project
    label: "Add files",
    from: ["*open"],
    to: null,
    versioned: false,
    requires: ["files"],
  },
  share_file: {
    actor: "studio",
    label: "Share file with client",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["file_id"],
  },
  require_consultation: {
    actor: "studio",
    label: "Flag consultation required",
    from: ["*open"],
    to: null,
    versioned: false,
    requires: ["reason"],
  },
  propose_consultation: {
    actor: "studio",
    label: "Propose consultation times",
    from: ["*open"],
    to: null,
    versioned: false,
    requires: ["slots"],
  },
  complete_consultation: {
    actor: "studio",
    label: "Record consultation outcome",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["consultation_id", "outcome", "next_action", "next_action_due"],
  },
  cancel_consultation: {
    actor: "studio",
    label: "Cancel consultation",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["consultation_id", "reason"],
  },
  // Client commands: each is guarded by the state of its own subject.
  respond_quote: {
    actor: "client",
    label: "Respond to quote",
    from: ["quote_issued"],
    to: "@decision",
    versioned: false,
    requires: ["quote_id", "response"],
  },
  respond_artwork: {
    actor: "client",
    label: "Respond to artwork",
    from: ["client_approval"],
    to: "@decision",
    versioned: false,
    requires: ["approval_id", "decision"],
  },
  request_consultation: {
    actor: "client",
    label: "Request a consultation",
    from: ["*open"],
    to: null,
    versioned: false,
    requires: ["reason"],
  },
  book_consultation: {
    actor: "client",
    label: "Choose a consultation time",
    from: ["*open"],
    to: null,
    versioned: false,
    requires: ["consultation_id", "start"],
  },
  confirm_receipt: {
    actor: "client",
    label: "Confirm you received your order",
    from: ["delivery"],
    to: "completed",
    versioned: false,
    requires: [],
  },
  send_message: {
    actor: "client",
    label: "Message the studio",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["message"],
  },
};

export const STUDIO_COMMANDS = Object.keys(COMMANDS).filter((name) => COMMANDS[name].actor === "studio");
export const CLIENT_COMMANDS = Object.keys(COMMANDS).filter((name) => COMMANDS[name].actor === "client");

export function startsFrom(command, status) {
  const def = COMMANDS[command];
  if (!def) return false;
  return def.from.some((from) => {
    if (from === "*any") return true;
    if (from === "*open") return !isClosed(status);
    if (from === "*active") return isActive(status);
    return from === status;
  });
}

export function nextProductionStatus(status) {
  const index = PRODUCTION_SEQUENCE.indexOf(status);
  return index >= 0 && index < PRODUCTION_SEQUENCE.length - 1 ? PRODUCTION_SEQUENCE[index + 1] : null;
}

const blank = (value) =>
  value === undefined || value === null || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && !value.length);

// Checks a command against the project's state and its required inputs. facts carries what the
// server loaded about related records (quotes, approvals, revision rounds, files).
// Returns { ok, code, message, to }.
export function checkCommand(command, project, input = {}, facts = {}) {
  const def = COMMANDS[command];
  if (!def) return fail("unknown_command", "That action is not available.");
  const status = project?.status;
  if (!startsFrom(command, status)) {
    return fail(
      "invalid_state",
      `“${def.label}” is not available while the project is ${STATUS_LABEL[status]?.toLowerCase() ?? status}.`,
    );
  }
  const missing = def.requires.filter((key) => blank(input[key]));
  if (missing.length) return fail("missing_input", `Required: ${missing.map((key) => key.replace(/_/g, " ")).join(", ")}.`, missing);

  let to = def.to;
  if (to === "@resume") to = project.hold_previous_status && !isClosed(project.hold_previous_status) && project.hold_previous_status !== "on_hold"
    ? project.hold_previous_status
    : "scope_review";
  if (to === "@next") to = nextProductionStatus(status);
  if (to === "@payment" || to === "@qc") to = null; // decided below from the command's effect

  switch (command) {
    case "send_quote": {
      const quote = facts.quote;
      if (!quote) return fail("not_found", "Quote not found.");
      if (quote.status !== "draft") return fail("invalid_subject", "Only a draft quote can be sent.");
      if (!(quote.line_items ?? []).length) return fail("invalid_subject", "Add at least one line item before sending.");
      if (!(Number(quote.total) > 0)) return fail("invalid_subject", "The quote total must be more than zero.");
      if (quote.valid_until && quote.valid_until < today(facts.now)) return fail("invalid_subject", "The quote's valid-until date has passed.");
      const exception = termsException(quote, facts.settings);
      if (exception === "net_terms") {
        if (!policyFrom(facts.settings).net_terms_enabled) return fail("invalid_subject", "Net terms are switched off in studio settings.");
        if (quote.terms_approved !== true) return fail("terms_approval_required", "Net terms need explicit approval: tick “I approve these credit terms” on the quote.");
      }
      if (exception && blank(quote.terms_reason)) return fail("missing_input", "Give a reason for the non-standard payment terms on the quote.", ["terms_reason"]);
      // A price below the studio's margin target is allowed, but never unexplained.
      const projected = projectedMargin(quote.total, quote.tax, quote.estimated_costs, facts.settings);
      if (projected.below_target && blank(quote.margin_exception_reason)) {
        return fail("missing_input", `This quote is below the ${projected.target}% margin target (${projected.margin}%). Say why before sending.`, ["margin_exception_reason"]);
      }
      if (!clientConfirmed(project) && !project.client_email) return fail("invalid_subject", "Add the client's email first: there is nobody to send the quote to.");
      break;
    }
    case "withdraw_quote":
      if (!facts.quote || facts.quote.status !== "sent") return fail("invalid_subject", "Only a quote awaiting the client can be withdrawn.");
      break;
    case "request_artwork_approval": {
      const files = facts.files ?? [];
      if (files.length !== new Set(input.file_ids ?? []).size) return fail("invalid_subject", "Choose files from this project.");
      break;
    }
    case "record_payment": {
      const amount = Number(input.amount);
      if (!(amount > 0)) return fail("invalid_input", "Enter an amount greater than zero.", ["amount"]);
      if (!PAYMENT_METHOD_KEYS.includes(input.method)) return fail("invalid_input", "Choose how it was paid.", ["method"]);
      const ref = String(input.reference ?? "").trim().toLowerCase();
      const twin = (facts.payments ?? []).find(
        (p) => p.status !== "voided" && p.kind === "payment" && String(p.reference ?? "").trim().toLowerCase() === ref && Math.abs(money(p.amount) - money(amount)) < 0.005,
      );
      if (twin && input.confirm_duplicate !== true) {
        return fail("possible_duplicate", `A ${money(amount).toFixed(2)} payment with reference “${input.reference}” is already recorded. Check it isn't the same payment; confirm to record it again.`);
      }
      // Reaching the deposit moves an accepted quote to "payment satisfied".
      if (project.status === "quote_accepted" && facts.finance) {
        const settled = money(facts.finance.net_paid + facts.finance.credited + amount);
        if (facts.finance.approved_total > 0 && settled + 0.005 >= facts.finance.deposit_required) to = "payment_satisfied";
      }
      break;
    }
    case "void_payment": {
      const entry = (facts.payments ?? []).find((p) => p.id === input.payment_id);
      if (!entry) return fail("not_found", "Ledger entry not found.");
      if (entry.status === "voided") return fail("invalid_subject", "That entry is already voided.");
      break;
    }
    case "record_refund": {
      const amount = Number(input.amount);
      if (!(amount > 0)) return fail("invalid_input", "Enter an amount greater than zero.", ["amount"]);
      if (!PAYMENT_METHOD_KEYS.includes(input.method)) return fail("invalid_input", "Choose how it was refunded.", ["method"]);
      const refundable = money((facts.finance?.net_paid ?? 0));
      if (amount > refundable + 0.005) return fail("invalid_input", `A refund can't exceed what was received (${refundable.toFixed(2)} net).`, ["amount"]);
      break;
    }
    case "record_credit": {
      const amount = Number(input.amount);
      if (!(amount > 0)) return fail("invalid_input", "Enter an amount greater than zero.", ["amount"]);
      if (!facts.finance?.approved_total) return fail("invalid_subject", "There is no accepted quote to credit.");
      if (amount > (facts.finance?.balance_due ?? 0) + 0.005) return fail("invalid_input", "A credit can't exceed the balance due.", ["amount"]);
      break;
    }
    case "set_payment_terms": {
      if (!PAYMENT_TERM_KEYS.includes(input.terms)) return fail("invalid_input", "Choose payment terms.", ["terms"]);
      if (!facts.acceptedQuote) return fail("invalid_subject", "Payment terms are set on the quote until the client accepts it.");
      if (isNetTerms(input.terms)) {
        if (!policyFrom(facts.settings).net_terms_enabled) return fail("invalid_subject", "Net terms are switched off in studio settings.");
        if (input.approve !== true) return fail("terms_approval_required", "Net terms need explicit approval: confirm “I approve these credit terms”.");
      }
      if (project.status === "quote_accepted" && (isNetTerms(input.terms) || (facts.finance && input.terms === "deposit" && facts.finance.net_paid + facts.finance.credited + 0.005 >= money((facts.finance.approved_total * policyFrom(facts.settings).default_deposit_percent) / 100)))) {
        to = "payment_satisfied";
      }
      break;
    }
    case "set_schedule": {
      const previous = project.confirmed_delivery ? String(project.confirmed_delivery).slice(0, 10) : "";
      if (input.promised_date && previous && input.promised_date > previous) {
        return fail("use_delay", "Moving a promised date later is a delay: use “Record a delay” so the client is told why.");
      }
      if (input.fulfilment_method && !["shipping", "pickup", "undecided"].includes(input.fulfilment_method)) return fail("invalid_input", "Choose shipping or pickup.");
      break;
    }
    case "record_delay": {
      const previous = project.confirmed_delivery ? String(project.confirmed_delivery).slice(0, 10) : "";
      if (previous && input.promised_date <= previous) return fail("invalid_input", "The new date must be later than the current promised date.", ["promised_date"]);
      break;
    }
    case "save_supplier_order":
      if (input.supplier_order_id && !(facts.supplierOrders ?? []).some((o) => o.id === input.supplier_order_id)) return fail("not_found", "Supplier order not found.");
      if (input.cost !== undefined && input.cost !== null && input.cost !== "" && !(Number(input.cost) >= 0)) return fail("invalid_input", "Cost must be zero or more.");
      break;
    case "record_cost":
      if (!COST_CATEGORY_KEYS.includes(input.category)) return fail("invalid_input", "Choose a cost category.", ["category"]);
      if (!(Number(input.amount) > 0)) return fail("invalid_input", "Enter an amount greater than zero.", ["amount"]);
      break;
    case "remove_cost":
      if (!(facts.costs ?? []).some((c) => c.id === input.cost_id && c.status !== "removed")) return fail("not_found", "Cost not found.");
      break;
    case "record_qc": {
      if (!["passed", "failed"].includes(input.result)) return fail("invalid_input", "Choose passed or failed.");
      const items = input.checklist ?? [];
      if (input.result === "passed" && items.some((item) => item.ok !== true)) return fail("invalid_input", "Every checklist item must pass before the order passes inspection.");
      if (input.result === "failed" && blank(input.notes)) return fail("missing_input", "Describe what failed and the rework needed.", ["notes"]);
      to = input.result === "failed" ? "production" : null;
      break;
    }
    case "mark_packed":
      if (facts.fulfillment && ["shipped", "ready_for_pickup", "delivered"].includes(facts.fulfillment.status)) return fail("invalid_subject", "The order has already left the studio or is ready for pickup.");
      break;
    case "record_shipment":
      if (project.fulfilment_method === "pickup") return fail("invalid_subject", "This order is set for local pickup. Change the delivery method first.");
      if (facts.finance && !facts.finance.release_allowed) return fail("payment_required", releaseMessage(facts.finance));
      if (facts.fulfillment?.status === "delivered") return fail("invalid_subject", "This order is already delivered.");
      break;
    case "schedule_pickup":
      if (project.fulfilment_method === "shipping") return fail("invalid_subject", "This order is set for shipping. Change the delivery method first.");
      if (facts.finance && !facts.finance.release_allowed) return fail("payment_required", releaseMessage(facts.finance));
      if (facts.fulfillment?.status === "delivered") return fail("invalid_subject", "This order is already delivered.");
      break;
    case "record_delivery":
    case "confirm_receipt":
      if (facts.finance && !facts.finance.release_allowed) return fail("payment_required", releaseMessage(facts.finance));
      if (command === "confirm_receipt" && !["shipped", "ready_for_pickup"].includes(facts.fulfillment?.status)) {
        return fail("invalid_subject", "Your order hasn't been shipped or made ready for pickup yet.");
      }
      break;
    case "report_issue":
      if (!["missing_items", "wrong_items", "quality", "damage", "delivery", "billing", "other"].includes(input.category)) return fail("invalid_input", "Choose what the issue is about.");
      if ((facts.issues ?? []).some((i) => i.status === "open" && i.description === input.description)) return fail("duplicate", "That issue is already reported.");
      break;
    case "resolve_issue": {
      const issue = (facts.issues ?? []).find((i) => i.id === input.issue_id);
      if (!issue) return fail("not_found", "Issue not found.");
      if (issue.status === "resolved") return fail("invalid_subject", "That issue is already resolved.");
      break;
    }
    case "archive_project":
      if (project.archived_at) return fail("invalid_subject", "This project is already archived.");
      if ((facts.issues ?? []).some((i) => i.status === "open")) return fail("not_ready", "Resolve the open issues before archiving.");
      if (project.status === "completed" && facts.finance && facts.finance.balance_due > 0.005) return fail("not_ready", "This project still has a balance due.");
      break;
    case "unarchive_project":
      if (!project.archived_at) return fail("invalid_subject", "This project isn't archived.");
      break;
    case "confirm_client_email":
      if (!project.client_email) return fail("invalid_subject", "There is no email address to confirm. Send a portal invitation with the client's email instead.");
      if (clientConfirmed(project) && project.client_confirmed_via !== "signed_in_email") return fail("invalid_subject", "The client's email is already confirmed.");
      break;
    case "send_portal_invite":
      if (!project.client_email && blank(input.email)) return fail("missing_input", "Enter the client's email address.", ["email"]);
      if (input.email && project.client_email && clientConfirmed(project) && String(input.email).toLowerCase() !== String(project.client_email).toLowerCase()) {
        return fail("invalid_subject", "The client's confirmed email can't be replaced here.");
      }
      break;
    case "authorize_production": {
      const gaps = productionGaps(project, facts);
      if (gaps.length) return fail("not_ready", `Not ready for production: ${gaps.join("; ")}.`, gaps);
      break;
    }
    case "advance_production":
      if (!to) return fail("invalid_state", "This project has no further production step.");
      if (input.to && input.to !== to) return fail("stale", "The production step has already moved on.");
      if (to === "delivery") {
        if (project.qc_status !== "passed") return fail("not_ready", "Record a passed quality inspection before releasing the order.");
        if (facts.finance && !facts.finance.release_allowed) return fail("payment_required", releaseMessage(facts.finance));
        if (!["shipping", "pickup"].includes(project.fulfilment_method)) return fail("not_ready", "Choose shipping or local pickup (Dates and delivery) before releasing the order.");
      }
      if (to === "completed") return fail("not_ready", "Record the delivery (or let the client confirm receipt) to complete the project.");
      break;
    case "set_revision_allowance": {
      const allowance = Number(input.allowance);
      if (!Number.isInteger(allowance) || allowance < 0 || allowance > 10) return fail("invalid_input", "Included revisions must be 0–10.");
      const used = (facts.rounds ?? []).filter((round) => round.status !== "cancelled" && round.included !== false).length;
      if (allowance < used) return fail("invalid_input", `${used} included round(s) are already used.`);
      break;
    }
    case "respond_quote": {
      const quote = facts.quote;
      if (!quote || quote.status !== "sent") return fail("invalid_subject", "This quote is no longer awaiting a response.");
      if (input.response === "approved" && quote.valid_until && quote.valid_until < today(facts.now)) {
        return fail("expired", "This quote has expired. Ask the studio for an updated quote, or request changes.");
      }
      if (!["approved", "changes_requested", "declined"].includes(input.response)) return fail("invalid_input", "Choose a response.");
      if (input.response !== "approved" && blank(input.note)) return fail("missing_input", "Tell the studio what should change.", ["note"]);
      to = input.response === "approved" ? (isNetTerms(quote.payment_terms) && quote.terms_approved === true ? "payment_satisfied" : "quote_accepted") : "scope_review";
      break;
    }
    case "respond_artwork": {
      const approval = facts.approval;
      if (!approval || approval.status !== "pending" || !["artwork", "revision"].includes(approval.kind)) {
        return fail("invalid_subject", "This artwork is no longer awaiting your approval.");
      }
      if (!["approved", "changes_requested"].includes(input.decision)) return fail("invalid_input", "Choose approve or request changes.");
      if (input.decision === "changes_requested") {
        if (blank(input.note)) return fail("missing_input", "Describe the changes you would like.", ["note"]);
        const round = nextRevision(project, facts.rounds ?? []);
        if (!round.included && input.accept_extra !== true) {
          return fail(
            "extra_round_acceptance_required",
            `Your project includes ${round.allowance} revision round${round.allowance === 1 ? "" : "s"}, and all are used. An extra round is charged separately: confirm you accept it to continue.`,
          );
        }
      }
      to = input.decision === "approved" ? null : "creative_development";
      break;
    }
    case "book_consultation": {
      const consultation = facts.consultation;
      if (!consultation || consultation.status !== "proposed") return fail("invalid_subject", "These times are no longer available. Ask the studio for new ones.");
      const slot = (consultation.proposed_slots ?? []).find((s) => s.start === input.start);
      if (!slot) return fail("invalid_input", "Choose one of the proposed times.");
      if (new Date(slot.start).getTime() < (facts.now ?? Date.now())) return fail("invalid_input", "That time has passed. Choose another.");
      break;
    }
    case "propose_consultation": {
      const slots = input.slots ?? [];
      if (slots.length > 5) return fail("invalid_input", "Propose at most five times.");
      if (slots.some((slot) => !(new Date(slot.start).getTime() > (facts.now ?? Date.now())))) return fail("invalid_input", "Proposed times must be in the future.");
      if (facts.consultation && !["required", "proposed"].includes(facts.consultation.status)) return fail("invalid_subject", "That consultation is already scheduled or closed.");
      break;
    }
    case "complete_consultation":
    case "cancel_consultation":
      if (!facts.consultation || ["completed", "cancelled"].includes(facts.consultation.status)) {
        return fail("invalid_subject", "That consultation is already closed.");
      }
      break;
    case "require_consultation":
    case "request_consultation":
      if (facts.openConsultation) return fail("duplicate", "A consultation is already open for this project.");
      break;
    case "request_client_action": {
      const due = String(input.due_date ?? "").trim();
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return fail("invalid_input", "Enter the respond-by date as a calendar date.", ["due_date"]);
      break;
    }
    case "resolve_client_action":
    case "cancel_client_action": {
      const action = facts.action;
      if (!action) return fail("not_found", "Action request not found.");
      if (action.status !== "outstanding") return fail("invalid_subject", "That request is already closed.");
      break;
    }
    case "log_phone_follow_up": {
      const at = Date.parse(String(input.occurred_at ?? ""));
      if (Number.isNaN(at)) return fail("invalid_input", "Enter the date and time of the call.", ["occurred_at"]);
      if (input.next_follow_up_at && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.next_follow_up_at).trim())) {
        return fail("invalid_input", "Enter the next follow-up as a calendar date.", ["next_follow_up_at"]);
      }
      break;
    }
    case "review_file":
      if (!facts.file) return fail("not_found", "File not found.");
      if (!["accepted", "needs_replacement"].includes(input.outcome)) return fail("invalid_input", "Choose an outcome.");
      if (input.outcome === "needs_replacement" && blank(input.note)) return fail("missing_input", "Say what the client should replace.", ["note"]);
      break;
    default:
      break;
  }
  return { ok: true, to: to ?? null };
}

function fail(code, message, fields) {
  return { ok: false, code, message, fields };
}

// The contact email was confirmed by its owner (signed-in submission, claim link) or attested by
// the studio. Projects created before this existed have no status and count as unconfirmed.
export const clientConfirmed = (project) => project?.client_link_status === "confirmed";

function releaseMessage(finance) {
  if (!finance.approved_total) return "There is no accepted quote for this order.";
  return `Payment required: ${finance.balance_due.toFixed(2)} is still due. Record the payment (or approve credit terms) before shipping, pickup or completion.`;
}

export function today(now) {
  return new Date(now ?? Date.now()).toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ */
/* Approvals and revisions                                             */
/* ------------------------------------------------------------------ */

// What still stands between this project and production authorization. Each approval is
// separate: the accepted quote, the recorded payment, and the client's latest artwork decision.
export function productionGaps(project, facts = {}) {
  const gaps = [];
  if (!facts.acceptedQuote) gaps.push("no accepted quote");
  if (facts.finance) {
    if (!facts.finance.production_allowed) gaps.push(facts.finance.terms === "full_upfront" ? "full payment not received" : "deposit not received");
  } else if (!project.payment_recorded_at) gaps.push("payment not recorded");
  const artwork = facts.latestArtworkApproval;
  if (!artwork) gaps.push("no artwork sent for approval");
  else if (artwork.status !== "approved") gaps.push("artwork not approved by the client");
  return gaps;
}

export function nextRevision(project, rounds) {
  const allowance = revisionAllowance(project);
  const counted = rounds.filter((round) => round.status !== "cancelled");
  const includedUsed = counted.filter((round) => round.included !== false).length;
  return {
    number: counted.length + 1,
    allowance,
    includedUsed,
    included: includedUsed < allowance,
    remaining: Math.max(0, allowance - includedUsed),
  };
}

/* ------------------------------------------------------------------ */
/* Client view                                                         */
/* ------------------------------------------------------------------ */

export const CLIENT_STAGES = [
  { key: "received", label: "Inquiry received", statuses: ["inquiry_received"], copy: "The studio is reading your request." },
  { key: "scope", label: "Scope review", statuses: ["scope_review"], copy: "The studio is confirming garments, quantities and pricing." },
  { key: "quote", label: "Quote", statuses: ["quote_issued", "quote_accepted", "payment_satisfied"], copy: "Your quotation and payment." },
  { key: "creative", label: "Creative development", statuses: ["creative_development", "client_approval"], copy: "Artwork and revisions." },
  { key: "production", label: "Production", statuses: ["production_authorized", "production", "quality_inspection"], copy: "Your order is being made and checked." },
  { key: "delivery", label: "Delivery", statuses: ["delivery", "completed"], copy: "Delivery and completion." },
];

const CLIENT_STATUS_COPY = {
  inquiry_received: "Your request is with the studio. A person reviews every inquiry.",
  scope_review: "The studio is confirming scope, garment options and pricing for your quote.",
  quote_issued: "Your quotation is ready for your review.",
  quote_accepted: "Thank you for accepting the quote. The studio will confirm payment arrangements.",
  payment_satisfied: "Payment arrangements are confirmed. Creative development starts next.",
  creative_development: "The studio is developing your artwork.",
  client_approval: "Artwork is ready for your approval.",
  production_authorized: "Production is authorized and being scheduled.",
  production: "Your order is in production.",
  quality_inspection: "Your order is being inspected before delivery.",
  delivery: "Your order is ready: on its way to you or awaiting pickup.",
  completed: "This project is complete.",
  on_hold: "This project is paused. The studio will be in touch about next steps.",
  cancelled: "This project has been closed.",
};

// The client's view of where the project stands and what, if anything, they need to do.
// facts: { pendingQuote, pendingArtwork, proposedConsultation, finance (client view), fulfillment, replaceFiles }.
export function clientStage(project, facts = {}) {
  const status = project.status;
  const index = CLIENT_STAGES.findIndex((stage) => stage.statuses.includes(status));
  const actions = [];
  if (facts.pendingQuote) actions.push({ key: "quote", tab: "approvals", label: "Review your quote", id: facts.pendingQuote.id });
  if (facts.pendingArtwork) actions.push({ key: "artwork", tab: "approvals", label: "Approve or comment on artwork", id: facts.pendingArtwork.id });
  if (facts.proposedConsultation) actions.push({ key: "consultation", tab: "consultation", label: "Choose a consultation time", id: facts.proposedConsultation.id });
  if (facts.replaceFiles?.length) actions.push({ key: "files", tab: "files", label: `Replace ${facts.replaceFiles.length === 1 ? "a file" : `${facts.replaceFiles.length} files`} the studio flagged`, id: facts.replaceFiles[0].id });
  if (facts.finance?.due_now > 0 && !isClosed(status)) {
    actions.push({ key: "payment", tab: "overview", anchor: "payment", label: `${facts.finance.status === "deposit_due" ? "Deposit" : "Balance"} due: ${formatMoneyShort(facts.finance.due_now)}`, id: "payment" });
  }
  if (status === "delivery" && ["shipped", "ready_for_pickup"].includes(facts.fulfillment?.status)) {
    actions.push({ key: "receipt", tab: "overview", anchor: "delivery", label: facts.fulfillment.status === "shipped" ? "Confirm your order arrived" : "Confirm you picked up your order", id: "receipt" });
  }
  return {
    index,
    stage: index >= 0 ? CLIENT_STAGES[index] : null,
    paused: status === "on_hold",
    closed: status === "cancelled",
    complete: status === "completed",
    summary: CLIENT_STATUS_COPY[status] ?? "",
    actions,
    waitingOn: actions.length ? "you" : isClosed(status) ? "nobody" : "studio",
  };
}

/* ------------------------------------------------------------------ */
/* Studio queues                                                        */
/* ------------------------------------------------------------------ */

// Every Command Centre count and queue page comes from these definitions, computed by one
// server function, so a count and the list behind it cannot disagree.
export const QUEUES = {
  new: { label: "New inquiries", hint: "Awaiting first review", tab: "overview", empty: "No unreviewed inquiries." },
  scope: { label: "Scope review", hint: "Pricing and garment selection", tab: "quotes", empty: "Nothing in scope review." },
  quotes_out: { label: "Quotes out", hint: "Awaiting client response", tab: "quotes", empty: "No quotes awaiting a response." },
  artwork: { label: "Artwork to review", hint: "Client files not yet reviewed", tab: "files", empty: "No client files waiting on review." },
  approvals: { label: "Client approvals", hint: "Waiting on the client", tab: "approvals", empty: "Nothing awaiting client approval." },
  blocked: { label: "Blocked projects", hint: "On hold, with reason and resolution", tab: "overview", empty: "No projects on hold." },
  consultation: { label: "Consultation required", hint: "Times to propose or confirm", tab: "communications", empty: "No consultations pending." },
  consultations_upcoming: { label: "Consultations ahead", hint: "Booked consultations in the next seven days", tab: "communications", empty: "No consultations booked in the next week." },
  replies: { label: "Client email replies", hint: "Replies logged and not yet handled", tab: "communications", empty: "No unhandled replies." },
  follow_up: { label: "Follow-up due", hint: "Next action due today or overdue", tab: "overview", empty: "Nothing due. The studio is current." },
  failed: { label: "Failed notifications", hint: "Emails that did not send", tab: "communications", empty: "Every notification was delivered." },
  messages: { label: "Client messages", hint: "Unhandled messages", tab: "communications", empty: "No unhandled messages." },
  in_production: { label: "In production", hint: "Authorized through inspection", tab: "production", empty: "Nothing in production." },
  payments_due: { label: "Payments due", hint: "Deposits to collect and balances blocking release", tab: "payments", empty: "No payments outstanding." },
  late: { label: "Late or at risk", hint: "Promised date passed or within 2 days", tab: "production", empty: "Every promised date is on track." },
  issues: { label: "Open issues", hint: "Problems reported after production", tab: "production", empty: "No open issues." },
};
export const QUEUE_KEYS = Object.keys(QUEUES);

export const PROJECT_TABS = [
  { key: "overview", label: "Overview" },
  { key: "whiteboard", label: "Whiteboard" },
  { key: "files", label: "Files" },
  { key: "quotes", label: "Quotes" },
  { key: "payments", label: "Payments" },
  { key: "approvals", label: "Approvals" },
  { key: "production", label: "Production" },
  { key: "communications", label: "Communications" },
  { key: "activity", label: "Activity" },
];
export const PROJECT_TAB_KEYS = PROJECT_TABS.map((tab) => tab.key);

export const CLIENT_TABS = [
  { key: "overview", label: "Overview" },
  { key: "board", label: "Creative board" },
  { key: "approvals", label: "Approvals" },
  { key: "consultation", label: "Consultation" },
  { key: "files", label: "Files" },
  { key: "messages", label: "Messages" },
];
export const CLIENT_TAB_KEYS = CLIENT_TABS.map((tab) => tab.key);

// A "from" link may only point back into the studio, never off-site.
export function safeStudioReturn(from) {
  if (typeof from !== "string") return "";
  if (!from.startsWith("/studio") || from.startsWith("//") || /[\r\n]/.test(from)) return "";
  return from.slice(0, 400);
}

const formatMoneyShort = (value) => `$${(Number(value) || 0).toFixed(2)}`;