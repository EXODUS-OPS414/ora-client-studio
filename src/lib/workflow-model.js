// The project workflow, as data. Pure and isomorphic: the server enforces it, the studio and the
// client portal read it to show only the actions a project's state allows. Nothing here talks to
// Base44; workflow.server.js applies these rules inside idempotent commands.
import { STATUS_LABEL } from "@/lib/intakeOptions";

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
    from: ["quote_accepted"],
    to: "payment_satisfied",
    versioned: true,
    requires: ["payment_note"],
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
  post_update: {
    actor: "studio",
    label: "Post update",
    from: ["*any"],
    to: null,
    versioned: false,
    requires: ["message"],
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

  switch (command) {
    case "send_quote": {
      const quote = facts.quote;
      if (!quote) return fail("not_found", "Quote not found.");
      if (quote.status !== "draft") return fail("invalid_subject", "Only a draft quote can be sent.");
      if (!(quote.line_items ?? []).length) return fail("invalid_subject", "Add at least one line item before sending.");
      if (!(Number(quote.total) > 0)) return fail("invalid_subject", "The quote total must be more than zero.");
      if (quote.valid_until && quote.valid_until < today(facts.now)) return fail("invalid_subject", "The quote's valid-until date has passed.");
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
    case "authorize_production": {
      const gaps = productionGaps(project, facts);
      if (gaps.length) return fail("not_ready", `Not ready for production: ${gaps.join("; ")}.`, gaps);
      break;
    }
    case "advance_production":
      if (!to) return fail("invalid_state", "This project has no further production step.");
      if (input.to && input.to !== to) return fail("stale", "The production step has already moved on.");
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
      if (!["approved", "changes_requested", "declined"].includes(input.response)) return fail("invalid_input", "Choose a response.");
      if (input.response !== "approved" && blank(input.note)) return fail("missing_input", "Tell the studio what should change.", ["note"]);
      to = input.response === "approved" ? "quote_accepted" : "scope_review";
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
  if (!project.payment_recorded_at) gaps.push("payment not recorded");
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
  delivery: "Your order is on its way.",
  completed: "This project is complete.",
  on_hold: "This project is paused. The studio will be in touch about next steps.",
  cancelled: "This project has been closed.",
};

// The client's view of where the project stands and what, if anything, they need to do.
// facts: { pendingQuote, pendingArtwork, proposedConsultation }.
export function clientStage(project, facts = {}) {
  const status = project.status;
  const index = CLIENT_STAGES.findIndex((stage) => stage.statuses.includes(status));
  const actions = [];
  if (facts.pendingQuote) actions.push({ key: "quote", tab: "approvals", label: "Review your quote", id: facts.pendingQuote.id });
  if (facts.pendingArtwork) actions.push({ key: "artwork", tab: "approvals", label: "Approve or comment on artwork", id: facts.pendingArtwork.id });
  if (facts.proposedConsultation) actions.push({ key: "consultation", tab: "consultation", label: "Choose a consultation time", id: facts.proposedConsultation.id });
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
  follow_up: { label: "Follow-up due", hint: "Next action due today or overdue", tab: "overview", empty: "Nothing due. The studio is current." },
  failed: { label: "Failed notifications", hint: "Emails that did not send", tab: "communications", empty: "Every notification was delivered." },
  messages: { label: "Client messages", hint: "Unhandled messages", tab: "communications", empty: "No unhandled messages." },
  in_production: { label: "In production", hint: "Authorized through inspection", tab: "production", empty: "Nothing in production." },
};
export const QUEUE_KEYS = Object.keys(QUEUES);

export const PROJECT_TABS = [
  { key: "overview", label: "Overview" },
  { key: "whiteboard", label: "Whiteboard" },
  { key: "files", label: "Files" },
  { key: "quotes", label: "Quotes" },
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

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

const money = (value) => Math.round((Number(value) || 0) * 100) / 100;

export function quoteTotals(quote) {
  const lines = (quote.line_items ?? []).map((line) => {
    const quantity = Number(line.quantity) || 0;
    const unit = money(line.unit_price);
    return { ...line, quantity, unit_price: unit, amount: money(quantity * unit) };
  });
  const subtotal = money(lines.reduce((sum, line) => sum + line.amount, 0));
  const discount = money(quote.discount);
  const shipping = money(quote.shipping);
  const tax = money(quote.tax);
  const total = money(subtotal - discount + shipping + tax);
  const depositPercent = Math.min(100, Math.max(0, Number(quote.deposit_percent) || 0));
  return {
    line_items: lines,
    subtotal,
    discount,
    shipping,
    tax,
    total,
    deposit_percent: depositPercent,
    deposit_amount: money((total * depositPercent) / 100),
  };
}

export function formatMoney(value, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(Number(value) || 0);
  } catch {
    return `${currency} ${(Number(value) || 0).toFixed(2)}`;
  }
}
