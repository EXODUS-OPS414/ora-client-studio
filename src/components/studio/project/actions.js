// Field lists for the studio's command forms. Required fields mirror COMMANDS[].requires in
// workflow-model.js; the server checks them again.
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { nextProductionStatus } from "@/lib/workflow-model";
import { todayInput } from "@/components/workflow/ui";

const due = (label = "Due", offset = 1) => ({ name: "next_action_due", label, type: "date", required: true, defaultValue: todayInput(offset) });
const nextAction = (hint) => ({ name: "next_action", label: "Next action", required: true, hint });

export const ACTION_SPECS = {
  review_inquiry: {
    title: "Record review outcome",
    submit: "Complete review",
    success: "Review recorded. The project is in scope review.",
    fields: [
      { name: "outcome", label: "Review outcome", type: "textarea", required: true, hint: "What you decided and why. Internal: the client sees only that review is complete." },
      nextAction("What happens next, and who does it."),
      due("Next action due", 1),
      { name: "consultation_needed", label: "A consultation is needed", type: "checkbox", hint: "Adds this project to the Consultation required queue." },
    ],
  },
  record_payment: {
    title: "Record payment",
    submit: "Record payment",
    success: "Payment recorded. The client has been told.",
    fields: [
      { name: "payment_note", label: "Payment details", type: "textarea", required: true, hint: "Method, amount and date, e.g. “50% deposit by bank transfer, received 12 Dec”." },
      { name: "amount", label: "Amount received", type: "number", min: 0, step: "0.01" },
    ],
  },
  start_creative: {
    title: "Start creative development",
    submit: "Start creative",
    success: "Creative development started.",
    fields: [nextAction("e.g. “First concepts to the client”"), due("Due", 3)],
  },
  authorize_production: {
    title: "Authorize production",
    submit: "Authorize production",
    success: "Production authorized. The client has been told.",
    fields: [{ name: "note", label: "Authorization note", type: "textarea", hint: "Internal record of what was checked." }],
    confirm: "I have checked the accepted quote, the payment and the approved artwork.",
  },
  advance_production: (project) => {
    const to = nextProductionStatus(project.status);
    const tellsClient = to === "delivery" || to === "completed";
    return {
      title: `Move to ${STATUS_LABEL[to] ?? to}`,
      submit: `Move to ${STATUS_LABEL[to] ?? to}`,
      success: `Moved to ${STATUS_LABEL[to] ?? to}.`,
      hidden: { to },
      fields: [
        { name: "note", label: "Note", type: "textarea", hint: "Internal." },
        ...(to === "completed" ? [] : [{ name: "next_action", label: "Next action", hint: "Optional; defaults to the next step." }, { name: "next_action_due", label: "Due", type: "date", defaultValue: todayInput(3) }]),
        ...(tellsClient ? [{ name: "client_message", label: "Message for the client's email", type: "textarea", hint: "Optional. The client is emailed at this step." }] : []),
      ],
    };
  },
  hold_project: {
    title: "Put on hold",
    submit: "Put on hold",
    success: "Project on hold. It is listed under Blocked projects.",
    tone: "danger",
    fields: [
      { name: "reason", label: "Reason", type: "textarea", required: true, hint: "Why the project cannot move. Internal." },
      { name: "resolution", label: "What resolves it", type: "textarea", required: true, hint: "The specific thing that unblocks it." },
      due("Review the hold by", 3),
      { name: "notify_client", label: "Email the client", type: "checkbox" },
      { name: "client_message", label: "Message for the client", type: "textarea", showIf: (v) => v.notify_client, hint: "Shown on their project page and in the email." },
    ],
  },
  resume_project: (project) => ({
    title: "Resume project",
    submit: `Resume (${STATUS_LABEL[project.hold_previous_status] ?? "scope review"})`,
    success: "Project resumed.",
    fields: [{ name: "note", label: "How the hold was resolved", type: "textarea", required: true }, nextAction(), due("Due", 1)],
  }),
  cancel_project: {
    title: "Cancel project",
    submit: "Cancel project",
    success: "Project cancelled.",
    tone: "danger",
    confirm: "I understand this closes the project and withdraws any open quote or approval.",
    fields: [
      { name: "reason", label: "Reason", type: "textarea", required: true, hint: "Internal." },
      { name: "notify_client", label: "Email the client", type: "checkbox" },
      { name: "client_message", label: "Message for the client", type: "textarea", showIf: (v) => v.notify_client },
    ],
  },
  set_next_action: (project) => ({
    title: "Next action",
    submit: "Save next action",
    success: "Next action saved.",
    fields: [
      { name: "next_action", label: "Next action", required: true, defaultValue: project.next_action || "" },
      { name: "next_action_due", label: "Due", type: "date", required: true, defaultValue: String(project.next_action_due || "").slice(0, 10) || todayInput(1) },
      { name: "owner_email", label: "Owner email", defaultValue: project.owner_email || "" },
      {
        name: "priority",
        label: "Priority",
        type: "select",
        defaultValue: project.priority || "normal",
        options: ["low", "normal", "high", "urgent"].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
      },
      { name: "internal_notes", label: "Internal notes", type: "textarea", max: 4000, defaultValue: project.internal_notes || "", hint: "Never shown to the client." },
    ],
  }),
  set_revision_allowance: (project, view) => ({
    title: "Included revision rounds",
    submit: "Save allowance",
    success: "Revision allowance updated.",
    fields: [
      { name: "allowance", label: "Rounds included in the quote", type: "number", required: true, min: view?.revision?.used ?? 0, maxValue: 10, defaultValue: String(view?.revision?.allowance ?? 2) },
      { name: "reason", label: "Reason", required: true, hint: "e.g. “Agreed 3 rounds in quote v2”." },
    ],
  }),
  withdraw_quote: {
    title: "Withdraw quote",
    submit: "Withdraw quote",
    success: "Quote withdrawn. The project is back in scope review.",
    tone: "danger",
    fields: [{ name: "reason", label: "Reason", type: "textarea", required: true, hint: "Internal." }, nextAction("e.g. “Send revised quote”"), due("Due", 1)],
  },
  post_update: {
    title: "Post an update",
    submit: "Post",
    success: "Posted.",
    fields: [
      { name: "message", label: "Message", type: "textarea", required: true },
      { name: "visible_to_client", label: "Show on the client's project page", type: "checkbox" },
      { name: "send_email", label: "Also email the client", type: "checkbox", showIf: (v) => v.visible_to_client },
    ],
  },
  require_consultation: {
    title: "Flag consultation required",
    submit: "Flag",
    success: "Added to the Consultation required queue.",
    fields: [{ name: "reason", label: "What the consultation is for", type: "textarea", required: true }],
  },
  complete_consultation: {
    title: "Record consultation outcome",
    submit: "Save outcome",
    success: "Consultation outcome recorded.",
    fields: [{ name: "outcome", label: "Outcome", type: "textarea", required: true, hint: "Internal." }, nextAction(), due("Due", 1)],
  },
  cancel_consultation: {
    title: "Cancel consultation",
    submit: "Cancel consultation",
    success: "Consultation cancelled.",
    tone: "danger",
    fields: [
      { name: "reason", label: "Reason", type: "textarea", required: true },
      { name: "notify_client", label: "Email the client", type: "checkbox", defaultValue: true },
      { name: "client_message", label: "Message for the client", type: "textarea", showIf: (v) => v.notify_client },
    ],
  },
};

export function actionSpec(command, project, view) {
  const spec = ACTION_SPECS[command];
  return typeof spec === "function" ? spec(project, view) : spec;
}

// The one action that moves the project on, for the header and the mobile action bar.
export function primaryAction(view) {
  const { project, allowed, production_gaps: gaps, approvals } = view;
  const has = (c) => allowed.includes(c);
  switch (project.status) {
    case "inquiry_received":
      return { label: "Review inquiry", tab: "overview", action: "review_inquiry" };
    case "scope_review":
      return { label: "Prepare quote", tab: "quotes", action: "quote" };
    case "quote_issued":
      return { label: "View quote (awaiting client)", tab: "quotes" };
    case "quote_accepted":
      return { label: "Record payment", tab: "overview", action: "record_payment" };
    case "payment_satisfied":
      return { label: "Start creative", tab: "overview", action: "start_creative" };
    case "creative_development":
      return { label: "Send artwork for approval", tab: "approvals", action: "request_artwork_approval" };
    case "client_approval":
      if (!gaps.length) return { label: "Authorize production", tab: "approvals", action: "authorize_production" };
      return { label: approvals.some((a) => a.status === "pending") ? "Artwork with client" : "Review approvals", tab: "approvals" };
    case "on_hold":
      return { label: "Resume project", tab: "overview", action: "resume_project" };
    default:
      if (has("advance_production")) return { label: `Move to ${STATUS_LABEL[nextProductionStatus(project.status)]}`, tab: "production", action: "advance_production" };
      return null;
  }
}
