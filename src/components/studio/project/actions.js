// Field lists for the studio's command forms. Required fields mirror COMMANDS[].requires in
// workflow-model.js; the server checks them again.
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { nextProductionStatus } from "@/lib/workflow-model";
import { todayInput } from "@/components/workflow/ui";
import { COST_CATEGORIES, PAYMENT_METHODS, PAYMENT_TERMS, formatMoney } from "@/lib/finance-model";
import { missingDetailsRequest } from "@/components/studio/project/missing-details";

const opts = (map) => Object.entries(map).map(([value, label]) => ({ value, label: typeof label === "string" ? label : label.label }));
const methodField = (label = "Method") => ({ name: "method", label, type: "select", required: true, defaultValue: "bank_transfer", options: opts(PAYMENT_METHODS) });
const ISSUE_CATEGORIES = { missing_items: "Missing items", wrong_items: "Wrong items or sizes", quality: "Quality", damage: "Damaged", delivery: "Delivery", billing: "Billing", other: "Other" };

// The inspection every order passes before it is released. Each line must be ticked to pass.
export const QC_CHECKLIST = [
  { key: "count", label: "Piece count matches the order (sizes and quantities)" },
  { key: "garment", label: "Garment style, colour and fabric are as approved" },
  { key: "placement", label: "Decoration placement and size match the approved proof" },
  { key: "finish", label: "Stitching or print quality is clean (no loose threads, cracks, misregistration)" },
  { key: "defects", label: "No stains, holes, pulls or marks" },
  { key: "packing", label: "Folded, bagged and labelled for the client" },
];

const due = (label = "Due", offset = 1) => ({ name: "next_action_due", label, type: "date", required: true, defaultValue: todayInput(offset) });
// A local "now" for a form that records when something happened.
const nowInput = () => {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
};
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
  record_payment: (project, view) => {
    const f = view?.finance;
    const suggested = f ? (f.deposit_outstanding > 0 ? f.deposit_outstanding : f.balance_due) : 0;
    return {
      title: "Record payment received",
      submit: "Record payment",
      success: "Payment recorded in the ledger. The client has been sent a receipt.",
      fields: [
        { name: "amount", label: "Amount received (USD)", type: "number", required: true, min: 0.01, step: "0.01", defaultValue: suggested > 0 ? suggested.toFixed(2) : "", hint: f ? `Deposit outstanding ${formatMoney(f.deposit_outstanding)} · balance ${formatMoney(f.balance_due)}.` : undefined },
        methodField(),
        { name: "reference", label: "Reference", required: true, hint: "Square receipt, check number or transfer reference. Used to catch duplicates." },
        { name: "received_at", label: "Date received", type: "day", defaultValue: todayInput(0) },
        { name: "note", label: "Note", type: "textarea", hint: "Internal." },
        { name: "confirm_duplicate", label: "This is a separate payment that shares a reference with one already recorded", type: "checkbox", hint: "Tick only if the duplicate check stopped a genuine second payment." },
      ],
    };
  },
  void_payment: {
    title: "Void ledger entry",
    submit: "Void entry",
    success: "Entry voided. Balances recalculated.",
    tone: "danger",
    fields: [{ name: "reason", label: "Why it is void", type: "textarea", required: true, hint: "e.g. “Recorded twice”, “Check bounced”. Kept in the audit history." }],
  },
  record_refund: (project, view) => ({
    title: "Record refund",
    submit: "Record refund",
    success: "Refund recorded.",
    tone: "danger",
    fields: [
      { name: "amount", label: "Amount refunded (USD)", type: "number", required: true, min: 0.01, step: "0.01", hint: view?.finance ? `Up to ${formatMoney(view.finance.net_paid)} received.` : undefined },
      methodField("Refunded by"),
      { name: "reference", label: "Reference", required: true },
      { name: "received_at", label: "Date", type: "day", defaultValue: todayInput(0) },
      { name: "reason", label: "Reason", type: "textarea", required: true, hint: "Internal record." },
      { name: "client_message", label: "Message for the client", type: "textarea", hint: "Optional. The client is emailed a refund confirmation." },
    ],
  }),
  record_credit: {
    title: "Apply a credit",
    submit: "Apply credit",
    success: "Credit applied to the balance.",
    fields: [
      { name: "amount", label: "Credit amount (USD)", type: "number", required: true, min: 0.01, step: "0.01" },
      { name: "reason", label: "Reason", type: "textarea", required: true, hint: "e.g. “Goodwill credit for late delivery”. Reduces what the client owes." },
    ],
  },
  set_payment_terms: (project, view) => ({
    title: "Change payment terms",
    submit: "Save terms",
    success: "Payment terms updated and recorded.",
    fields: [
      { name: "terms", label: "Terms", type: "select", required: true, defaultValue: view?.finance?.terms || "deposit", options: opts(PAYMENT_TERMS).filter((o) => view?.policy?.net_terms_enabled || !o.value.startsWith("net")) },
      { name: "reason", label: "Reason", type: "textarea", required: true, hint: "Why this client gets these terms. Kept in the audit history." },
      { name: "approve", label: "I approve these credit terms for this client", type: "checkbox", showIf: (v) => String(v.terms).startsWith("net"), hint: "Net terms let the order ship before payment. The invoice falls due that many days after delivery." },
    ],
  }),
  confirm_client_email: (project) => ({
    title: "Confirm the client's email",
    submit: "Confirm email",
    success: "Email confirmed. The project now appears in the client's portal.",
    confirm: `I have confirmed with the client directly that ${project.client_email} is their address.`,
    fields: [{ name: "reason", label: "How it was confirmed", type: "textarea", required: true, hint: "e.g. “Spoke to Jordan by phone on 9 Dec and read the address back”." }],
  }),
  send_portal_invite: (project) => ({
    title: "Send a portal link",
    submit: "Send link",
    success: "Link sent. The project joins the client's portal when they open it signed in as that address.",
    fields: [
      { name: "email", label: "Client email", defaultValue: project.client_email || "", hint: project.client_email ? "Change only if the client gave you a different address." : "The address the link is sent to." },
      { name: "message", label: "Personal note", type: "textarea" },
    ],
  }),
  set_schedule: (project) => ({
    title: "Dates and delivery",
    submit: "Save",
    success: "Saved.",
    transform: (input) => {
      const keys = ["name", "line1", "line2", "city", "region", "postal_code", "country"];
      const ship_to = Object.fromEntries(keys.map((k) => [k, input[`ship_${k}`] ?? ""]));
      const out = Object.fromEntries(Object.entries(input).filter(([k]) => !k.startsWith("ship_")));
      return input.fulfilment_method === "shipping" ? { ...out, ship_to } : out;
    },
    fields: [
      { name: "fulfilment_method", label: "Delivery method", type: "select", defaultValue: project.fulfilment_method || "undecided", options: [{ value: "undecided", label: "Not decided yet" }, { value: "shipping", label: "Ship to the client" }, { value: "pickup", label: "Local pickup" }] },
      { name: "promised_date", label: "Promised delivery date", type: "day", defaultValue: String(project.confirmed_delivery || "").slice(0, 10), hint: "The date the client is told. To move it later, record a delay instead." },
      { name: "expected_ship_date", label: "Expected ready / ship date", type: "day", defaultValue: String(project.expected_ship_date || "").slice(0, 10), hint: "Internal working date." },
      ...["name", "line1", "line2", "city", "region", "postal_code", "country"].map((k) => ({
        name: `ship_${k}`,
        label: { name: "Ship to (name)", line1: "Address line 1", line2: "Address line 2", city: "City", region: "State", postal_code: "ZIP", country: "Country" }[k],
        defaultValue: project.ship_to?.[k] ?? (k === "country" ? "US" : ""),
        showIf: (v) => v.fulfilment_method === "shipping",
      })),
      { name: "notify_client", label: "Email the client the confirmed date", type: "checkbox" },
    ],
  }),
  record_delay: (project) => ({
    title: "Record a delay",
    submit: "Record delay",
    success: "Delay recorded and the client has been told.",
    tone: "danger",
    fields: [
      { name: "promised_date", label: "New promised date", type: "day", required: true, hint: project.confirmed_delivery ? `Currently ${String(project.confirmed_delivery).slice(0, 10)}.` : undefined },
      { name: "reason", label: "Cause (internal)", type: "textarea", required: true },
      { name: "client_message", label: "What the client is told", type: "textarea", required: true, hint: "Plain and honest: what happened, the new date, what you're doing about it." },
    ],
  }),
  save_supplier_order: (project, view, keySuffix) => {
    const order = (view?.supplier_orders ?? []).find((o) => o.id === keySuffix) ?? {};
    return {
      title: order.id ? `Update ${order.supplier_name}` : "Add supplier or decorator order",
      submit: order.id ? "Save" : "Add order",
      success: "Supplier order saved.",
      fields: [
        { name: "role", label: "For", type: "select", required: true, defaultValue: order.role || "garments", options: [{ value: "garments", label: "Garments / blanks" }, { value: "decoration", label: "Decoration (embroidery, print)" }, { value: "digitization", label: "Digitization" }, { value: "packaging", label: "Packaging" }, { value: "other", label: "Other" }] },
        { name: "supplier_name", label: "Supplier", required: true, defaultValue: order.supplier_name || "" },
        { name: "reference", label: "Their order / PO reference", defaultValue: order.reference || "" },
        { name: "status", label: "Status", type: "select", required: true, defaultValue: order.status || "ordered", options: ["planned", "ordered", "in_progress", "received", "issue", "cancelled"].map((value) => ({ value, label: value.replace("_", " ").replace(/^./, (c) => c.toUpperCase()) })) },
        { name: "ordered_at", label: "Ordered", type: "day", defaultValue: order.ordered_at || todayInput(0) },
        { name: "expected_at", label: "Expected", type: "day", defaultValue: order.expected_at || "" },
        { name: "received_at", label: "Received", type: "day", defaultValue: order.received_at || "" },
        { name: "cost", label: "Cost (USD)", type: "number", min: 0, step: "0.01", defaultValue: order.cost ?? "", hint: "Internal. Counts toward the project's costs." },
        { name: "notes", label: "Notes", type: "textarea", defaultValue: order.notes || "" },
      ],
      hidden: order.id ? { supplier_order_id: order.id } : {},
    };
  },
  record_cost: {
    title: "Record a cost",
    submit: "Add cost",
    success: "Cost recorded.",
    fields: [
      { name: "category", label: "Category", type: "select", required: true, defaultValue: "garments", options: opts(COST_CATEGORIES) },
      { name: "amount", label: "Amount (USD)", type: "number", required: true, min: 0.01, step: "0.01" },
      { name: "description", label: "Description", required: true, hint: "e.g. “11 × women's quarter-zip, navy”" },
      { name: "incurred_at", label: "Date", type: "day", defaultValue: todayInput(0) },
    ],
  },
  remove_cost: { title: "Remove cost", submit: "Remove", success: "Cost removed.", tone: "danger", fields: [{ name: "reason", label: "Reason", required: true }] },
  set_margin_exception: (project) => ({
    title: "Explain the margin",
    submit: "Save explanation",
    success: "Explanation saved.",
    fields: [{ name: "reason", label: "Why this project is below target", type: "textarea", required: true, defaultValue: project.margin_exception_reason || "", hint: "Internal only. e.g. “Introductory price for a new school account”." }],
  }),
  record_qc: {
    title: "Record quality inspection",
    submit: "Save inspection",
    success: "Inspection recorded.",
    transform: (input) => {
      const checklist = QC_CHECKLIST.map((item) => ({ key: item.key, label: item.label, ok: !!input[`qc_${item.key}`] }));
      const out = Object.fromEntries(Object.entries(input).filter(([k]) => !k.startsWith("qc_")));
      return { ...out, checklist };
    },
    fields: [
      ...QC_CHECKLIST.map((item) => ({ name: `qc_${item.key}`, label: item.label, type: "checkbox" })),
      { name: "result", label: "Result", type: "select", required: true, defaultValue: "passed", options: [{ value: "passed", label: "Passed: every line checked" }, { value: "failed", label: "Failed: back to production for rework" }] },
      { name: "notes", label: "Notes", type: "textarea", hint: "Required when it fails: what failed and the rework needed." },
    ],
  },
  mark_packed: {
    title: "Mark packed",
    submit: "Mark packed",
    success: "Marked packed.",
    fields: [{ name: "packages", label: "Number of packages", type: "number", min: 1, step: "1", defaultValue: "1" }, { name: "note", label: "Note", type: "textarea" }],
  },
  record_shipment: {
    title: "Record shipment",
    submit: "Record shipment",
    success: "Shipment recorded. The client has the tracking link.",
    fields: [
      { name: "carrier", label: "Carrier", type: "select", required: true, defaultValue: "UPS", options: ["UPS", "USPS", "FedEx", "DHL", "Other"].map((value) => ({ value, label: value })) },
      { name: "tracking_number", label: "Tracking number", required: true },
      { name: "tracking_url", label: "Tracking link", hint: "Only for other carriers: UPS, USPS, FedEx and DHL links are built for you." },
      { name: "client_message", label: "Message for the client", type: "textarea" },
    ],
  },
  schedule_pickup: {
    title: "Schedule pickup",
    submit: "Schedule pickup",
    success: "Pickup scheduled. The client has been told.",
    fields: [
      { name: "pickup_start", label: "From", type: "datetime", required: true },
      { name: "pickup_end", label: "Until", type: "datetime" },
      { name: "pickup_location", label: "Where", required: true, hint: "Address and any instructions (door, buzzer, who to ask for)." },
      { name: "client_message", label: "Message for the client", type: "textarea" },
    ],
  },
  record_delivery: (project, view) => ({
    title: view?.fulfillment?.method === "pickup" || project.fulfilment_method === "pickup" ? "Record pickup" : "Record delivery",
    submit: "Record and complete",
    success: "Delivered. The project is complete.",
    fields: [{ name: "note", label: "How it was confirmed", type: "textarea", required: true, hint: "e.g. “Collected by Ms. Rivera, all 11 pieces checked”, “Carrier shows delivered 14 Dec”." }],
  }),
  report_issue: {
    title: "Log an issue",
    submit: "Log issue",
    success: "Issue logged.",
    fields: [
      { name: "category", label: "About", type: "select", required: true, defaultValue: "quality", options: opts(ISSUE_CATEGORIES) },
      { name: "description", label: "What happened", type: "textarea", required: true },
    ],
  },
  resolve_issue: {
    title: "Resolve issue",
    submit: "Resolve",
    success: "Issue resolved.",
    fields: [
      { name: "resolution", label: "Resolution", type: "textarea", required: true, hint: "Shown to the client when the client reported it." },
      { name: "notify_client", label: "Email the client", type: "checkbox", defaultValue: true },
    ],
  },
  archive_project: { title: "Archive project", submit: "Archive", success: "Archived. It no longer appears in queues.", fields: [{ name: "note", label: "Note", type: "textarea" }] },
  unarchive_project: { title: "Restore from archive", submit: "Restore", success: "Restored.", fields: [] },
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
  // The three separate communication actions. A client update is customer-visible and emailed by
  // default whenever the project has an address; an internal note can never reach the client.
  post_update: (project) => ({
    title: "Send client update",
    submit: "Send update",
    success: "Update saved.",
    preview: "client_message",
    fields: [
      { name: "message", label: "Update", type: "textarea", required: true, hint: "The client sees this on their project page." },
      { name: "visible_to_client", label: "Show on the client's project page", type: "checkbox", defaultValue: true },
      ...(project.client_email
        ? [{ name: "send_email", label: `Also email ${project.client_email}`, type: "checkbox", defaultValue: true, showIf: (v) => v.visible_to_client }]
        : []),
    ],
  }),
  internal_note: {
    title: "Add internal note",
    submit: "Save note",
    success: "Internal note saved. The client is not notified.",
    fields: [
      {
        name: "message",
        label: "Internal note",
        type: "textarea",
        required: true,
        hint: "Studio only. Never shown to the client and never emailed.",
      },
    ],
  },
  // Opens with a draft built from the qualification result: a message that asks only for what still
  // blocks pricing. It is editable, the email preview shows exactly what would be sent, and nothing
  // leaves the studio until someone has read it and submitted.
  request_client_action: (project) => {
    const draft = missingDetailsRequest(project);
    return {
      title: "Request a client action",
      submit: "Send request",
      success: "Request recorded.",
      preview: "client_message",
      confirm: "I've read this message and it asks only for what's still missing.",
      fields: [
        {
          name: "request",
          label: "What do you need from the client?",
          type: "textarea",
          required: true,
          defaultValue: draft,
          hint: draft
            ? "Drafted from what the qualification says is still missing. Edit anything before sending."
            : "e.g. “Confirm the size run” or “Approve the artwork proof”.",
        },
        { name: "due_date", label: "Respond by (optional)", type: "day", hint: "Recorded as the deadline and shown in the request email." },
      ],
    };
  },
  resolve_client_action: {
    title: "Mark resolved",
    submit: "Mark resolved",
    success: "Request marked resolved.",
    fields: [
      {
        name: "resolution",
        label: "How it was resolved",
        type: "textarea",
        required: true,
        hint: "Internal record. A reply from the client does not resolve a request by itself.",
      },
    ],
  },
  cancel_client_action: {
    title: "Cancel request",
    submit: "Cancel request",
    success: "Request cancelled.",
    tone: "danger",
    fields: [{ name: "reason", label: "Why it is cancelled", type: "textarea", required: true, hint: "Kept with the request in its history." }],
  },
  log_phone_follow_up: () => ({
    title: "Log phone follow-up",
    submit: "Save call",
    success: "Phone follow-up logged. Nothing was sent to the client.",
    fields: [
      { name: "occurred_at", label: "Date and time", type: "datetime", required: true, defaultValue: nowInput() },
      { name: "outcome", label: "Outcome", type: "textarea", required: true, hint: "What was agreed on the call." },
      { name: "notes", label: "Internal notes", type: "textarea", hint: "Studio only." },
      { name: "next_follow_up_at", label: "Next follow-up (optional)", type: "day" },
    ],
  }),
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

export function actionSpec(command, project, view, keySuffix = "") {
  const spec = ACTION_SPECS[command];
  return typeof spec === "function" ? spec(project, view, keySuffix) : spec;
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
      return { label: "Record deposit", tab: "payments", action: "record_payment" };
    case "payment_satisfied":
      return { label: "Start creative", tab: "overview", action: "start_creative" };
    case "creative_development":
      return { label: "Send artwork for approval", tab: "approvals", action: "request_artwork_approval" };
    case "client_approval":
      if (!gaps.length) return { label: "Authorize production", tab: "approvals", action: "authorize_production" };
      return { label: approvals.some((a) => a.status === "pending") ? "Artwork with client" : "Review approvals", tab: "approvals" };
    case "on_hold":
      return { label: "Resume project", tab: "overview", action: "resume_project" };
    case "quality_inspection":
      if (project.qc_status !== "passed") return { label: "Record inspection", tab: "production", action: "record_qc" };
      if (view.finance && !view.finance.release_allowed) return { label: "Balance due before release", tab: "payments", action: "record_payment" };
      if (!["shipping", "pickup"].includes(project.fulfilment_method)) return { label: "Choose delivery method", tab: "production", action: "set_schedule" };
      return { label: "Release for delivery", tab: "production", action: "advance_production" };
    case "delivery": {
      const f = view.fulfillment;
      if (view.finance && !view.finance.release_allowed) return { label: "Balance due before release", tab: "payments", action: "record_payment" };
      if (f && ["shipped", "ready_for_pickup"].includes(f.status)) return { label: f.status === "shipped" ? "Record delivery" : "Record pickup", tab: "production", action: "record_delivery" };
      return project.fulfilment_method === "pickup"
        ? { label: "Schedule pickup", tab: "production", action: "schedule_pickup" }
        : { label: "Record shipment", tab: "production", action: "record_shipment" };
    }
    default:
      if (has("advance_production") && nextProductionStatus(project.status) !== "completed") return { label: `Move to ${STATUS_LABEL[nextProductionStatus(project.status)]}`, tab: "production", action: "advance_production" };
      return null;
  }
}