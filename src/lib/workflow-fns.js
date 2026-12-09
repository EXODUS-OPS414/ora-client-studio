// Server functions for the project workflow: the studio's and the client's commands, the queue
// workload, project views, quote drafts, per-project boards and notification retries.
// Rules live in workflow-model.js; execution in workflow.server.js.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { COMMANDS, QUEUE_KEYS, QUEUES, clientConfirmed, quoteTotals } from "@/lib/workflow-model";
import { COST_CATEGORY_KEYS, PAYMENT_METHOD_KEYS, PAYMENT_TERM_KEYS, financeSummary, policyFrom, profitability } from "@/lib/finance-model";
import { requireAdmin, loadSettings, nextProjectCode, resolveOrigin, sendAndLog } from "@/lib/studio-core.server";
import {
  CommandError,
  clientProjectSummary,
  clientProjectView,
  computeWorkload,
  findProject,
  isOwner,
  maskEmail,
  redeemClaim,
  retryDelivery,
  rows,
  runCommand,
  studioProjectView,
  syncCalendar,
} from "@/lib/workflow.server";

const id = z.string().min(3).max(60);
const text = (max) => z.string().max(max);
const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));
const isoDate = z.string().min(10).max(40).refine((v) => !Number.isNaN(new Date(v).getTime()), "Enter a valid date");
const fileInput = z.object({
  file_uri: z.string().min(3).max(500),
  file_name: z.string().min(1).max(200),
  file_type: optionalText(120),
  kind: z.enum(["logo", "inspiration", "document", "proof"]).optional(),
});

// Per-command input. Anything not listed is dropped before the command sees it.
const INPUTS = {
  review_inquiry: z.object({ outcome: text(1000), next_action: text(300), next_action_due: isoDate, consultation_needed: z.boolean().optional() }),
  send_quote: z.object({ quote_id: id }),
  withdraw_quote: z.object({ quote_id: id, reason: text(1000), next_action: text(300), next_action_due: isoDate.optional() }),
  record_payment: z.object({
    amount: z.number().positive().max(10000000),
    method: z.enum(PAYMENT_METHOD_KEYS),
    reference: z.string().trim().min(1).max(200),
    received_at: optionalText(10),
    note: optionalText(1000),
    confirm_duplicate: z.boolean().optional(),
  }),
  void_payment: z.object({ payment_id: id, reason: text(500) }),
  record_refund: z.object({ amount: z.number().positive().max(10000000), method: z.enum(PAYMENT_METHOD_KEYS), reference: z.string().trim().min(1).max(200), reason: text(1000), received_at: optionalText(10), client_message: optionalText(1000) }),
  record_credit: z.object({ amount: z.number().positive().max(10000000), reason: text(1000) }),
  set_payment_terms: z.object({ terms: z.enum(PAYMENT_TERM_KEYS), reason: text(1000), approve: z.boolean().optional() }),
  confirm_client_email: z.object({ reason: text(500) }),
  send_portal_invite: z.object({ email: z.union([z.string().trim().toLowerCase().regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email"), z.literal("")]).optional(), message: optionalText(1000) }),
  set_schedule: z.object({
    promised_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
    expected_ship_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
    requested_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
    fulfilment_method: z.enum(["shipping", "pickup", "undecided"]).optional(),
    ship_to: z.object({ name: optionalText(160), line1: optionalText(160), line2: optionalText(160), city: optionalText(80), region: optionalText(80), postal_code: optionalText(20), country: optionalText(60) }).optional(),
    notify_client: z.boolean().optional(),
  }),
  record_delay: z.object({ promised_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reason: text(1000), client_message: text(2000), notify_client: z.boolean().optional() }),
  save_supplier_order: z.object({
    supplier_order_id: optionalText(60),
    role: z.enum(["garments", "decoration", "digitization", "packaging", "other"]),
    supplier_name: z.string().trim().min(1).max(160),
    reference: optionalText(160),
    status: z.enum(["planned", "ordered", "in_progress", "received", "issue", "cancelled"]),
    ordered_at: optionalText(10),
    expected_at: optionalText(10),
    received_at: optionalText(10),
    cost: z.union([z.number().min(0).max(10000000), z.null()]).optional(),
    notes: optionalText(1000),
  }),
  record_cost: z.object({ category: z.enum(COST_CATEGORY_KEYS), amount: z.number().positive().max(10000000), description: z.string().trim().min(1).max(300), incurred_at: optionalText(10) }),
  remove_cost: z.object({ cost_id: id, reason: text(500) }),
  set_margin_exception: z.object({ reason: text(1000) }),
  record_qc: z.object({
    result: z.enum(["passed", "failed"]),
    checklist: z.array(z.object({ key: z.string().max(40), label: z.string().max(160), ok: z.boolean(), note: optionalText(300) })).min(1).max(20),
    notes: optionalText(2000),
  }),
  mark_packed: z.object({ packages: z.number().int().min(1).max(500).optional(), note: optionalText(500) }),
  record_shipment: z.object({ carrier: z.string().trim().min(2).max(60), tracking_number: z.string().trim().min(4).max(80).regex(/^[A-Za-z0-9 -]+$/, "Letters, numbers and dashes only"), tracking_url: optionalText(500), shipped_at: optionalText(40), client_message: optionalText(1000) }),
  schedule_pickup: z.object({ pickup_start: isoDate, pickup_end: isoDate.optional().or(z.literal("")), pickup_location: z.string().trim().min(3).max(300), timezone: optionalText(60), client_message: optionalText(1000) }),
  record_delivery: z.object({ note: text(1000) }),
  report_issue: z.object({ category: z.enum(["missing_items", "wrong_items", "quality", "damage", "delivery", "billing", "other"]), description: z.string().trim().min(5).max(2000) }),
  resolve_issue: z.object({ issue_id: id, resolution: text(2000), notify_client: z.boolean().optional() }),
  archive_project: z.object({ note: optionalText(500) }),
  unarchive_project: z.object({}),
  confirm_receipt: z.object({ note: optionalText(1000) }),
  start_creative: z.object({ next_action: text(300), next_action_due: isoDate }),
  request_artwork_approval: z.object({ file_ids: z.array(id).min(1).max(20), note: optionalText(2000) }),
  authorize_production: z.object({ note: optionalText(1000) }),
  advance_production: z.object({ to: optionalText(40), note: optionalText(1000), next_action: optionalText(300), next_action_due: isoDate.optional(), client_message: optionalText(2000) }),
  hold_project: z.object({ reason: text(1000), resolution: text(1000), next_action_due: isoDate, notify_client: z.boolean().optional(), client_message: optionalText(2000) }),
  resume_project: z.object({ note: text(1000), next_action: text(300), next_action_due: isoDate }),
  cancel_project: z.object({ reason: text(1000), notify_client: z.boolean().optional(), client_message: optionalText(2000) }),
  set_next_action: z.object({
    next_action: text(300),
    next_action_due: isoDate,
    owner_email: optionalText(160),
    priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
    internal_notes: z.string().max(4000).optional(),
  }),
  set_revision_allowance: z.object({ allowance: z.number().int().min(0).max(10), reason: text(500) }),
  post_update: z.object({ message: text(2000), visible_to_client: z.boolean().optional(), send_email: z.boolean().optional() }),
  review_file: z.object({ file_id: id, outcome: z.enum(["accepted", "needs_replacement"]), note: optionalText(1000) }),
  add_files: z.object({ files: z.array(fileInput).min(1).max(10), visible_to_client: z.boolean().optional() }),
  share_file: z.object({ file_id: id, visible_to_client: z.boolean() }),
  require_consultation: z.object({ reason: text(1000) }),
  propose_consultation: z.object({
    consultation_id: optionalText(60),
    slots: z.array(z.object({ start: isoDate })).min(1).max(5),
    duration_minutes: z.number().int().min(15).max(180).optional(),
    timezone: optionalText(60),
    reason: optionalText(1000),
    message: optionalText(1000),
  }),
  complete_consultation: z.object({ consultation_id: id, outcome: text(2000), next_action: text(300), next_action_due: isoDate }),
  cancel_consultation: z.object({ consultation_id: id, reason: text(1000), notify_client: z.boolean().optional(), client_message: optionalText(1000) }),
  respond_quote: z.object({ quote_id: id, response: z.enum(["approved", "changes_requested", "declined"]), note: optionalText(2000) }),
  respond_artwork: z.object({ approval_id: id, decision: z.enum(["approved", "changes_requested"]), note: optionalText(2000), accept_extra: z.boolean().optional() }),
  request_consultation: z.object({ reason: text(1000) }),
  book_consultation: z.object({ consultation_id: id, start: isoDate }),
  send_message: z.object({ message: text(2000) }),
};

const commandEnvelope = z.object({
  command: z.string().max(60),
  project_id: id,
  command_id: z.string().min(8).max(80),
  expected_version: z.number().int().min(0).optional(),
  input: z.record(z.string(), z.any()).optional(),
  origin: optionalText(200),
});

function fail(status, message) {
  setResponseStatus(status);
  throw Object.assign(new Error(message), { status });
}

function parseInput(command, input) {
  const schema = INPUTS[command];
  if (!schema) fail(400, "That action is not available.");
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: { ok: false, code: "invalid_input", message: `${issue.path.join(".") || "input"}: ${issue.message}`, fields: parsed.error.issues.map((i) => i.path.join(".")) } };
  }
  return { value: parsed.data };
}

async function run(sr, args) {
  try {
    return await runCommand(sr, args);
  } catch (error) {
    if (error instanceof CommandError) fail(error.status, error.message);
    throw error;
  }
}

// A file reference may join a project only if no other project already holds it: otherwise
// anyone who learned a storage reference could attach someone else's private file to their own
// project and read it.
async function assertFilesFree(sr, project, files) {
  for (const file of files) {
    const users = await rows(sr.entities.ProjectFile, { file_uri: file.file_uri }, undefined, 5);
    if (users.some((row) => row.project_id !== project.id)) fail(409, "That file belongs to another project.");
  }
}

const actorFrom = (user, role) => ({ role, email: String(user.email ?? "").toLowerCase(), name: user.full_name || (role === "studio" ? "ORA studio" : "Client") });

/* ------------------------------------------------------------------ */
/* Commands                                                            */
/* ------------------------------------------------------------------ */

export const studioCommand = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(commandEnvelope)
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    if (COMMANDS[data.command]?.actor !== "studio") fail(400, "That action is not available.");
    const sr = context.getBase44().asServiceRole;
    const project = await findProject(sr, { project_id: data.project_id });
    if (!project) fail(404, "Project not found");
    const { value, error } = parseInput(data.command, data.input);
    if (error) return error;
    if (data.command === "add_files") await assertFilesFree(sr, project, value.files);
    return run(sr, {
      actor: actorFrom(context.user, "studio"),
      command: data.command,
      project,
      input: value,
      command_id: data.command_id,
      expected_version: data.expected_version,
      origin: data.origin,
    });
  });

const CLIENT_ALLOWED = new Set(Object.keys(COMMANDS).filter((name) => COMMANDS[name].actor === "client" || COMMANDS[name].clientToo));

export const clientCommand = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(commandEnvelope)
  .handler(async ({ data, context }) => {
    if (!CLIENT_ALLOWED.has(data.command)) fail(400, "That action is not available.");
    const sr = context.getBase44().asServiceRole;
    const project = await findProject(sr, { project_id: data.project_id });
    // The same answer for a missing project and someone else's, so ids reveal nothing.
    if (!project || !isOwner(context.user, project)) fail(404, "Project not found");
    const { value, error } = parseInput(data.command, data.input);
    if (error) return error;
    if (data.command === "add_files") {
      await assertFilesFree(sr, project, value.files);
      value.files = value.files.map((f) => ({ ...f, kind: f.kind === "proof" ? "document" : f.kind }));
    }
    return run(sr, { actor: actorFrom(context.user, "client"), command: data.command, project, input: value, command_id: data.command_id, origin: data.origin });
  });

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export const getWorkload = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ queue: z.enum(QUEUE_KEYS).optional() }).optional())
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const workload = await computeWorkload(sr);
    if (data?.queue) {
      return { counts: workload.counts, queue: data.queue, items: workload.queues[data.queue], generated_at: workload.generated_at };
    }
    // The Command Centre shows the first few items of each queue.
    const previews = Object.fromEntries(Object.entries(workload.queues).map(([key, items]) => [key, items.slice(0, 5)]));
    return { counts: workload.counts, previews, generated_at: workload.generated_at, labels: QUEUES };
  });

export const getStudioProject = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().min(3).max(40) }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await findProject(sr, { project_code: data.code });
    if (!project) return null;
    return studioProjectView(sr, project);
  });

export const getClientProjects = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const email = String(context.user.email ?? "").toLowerCase();
    if (!email) return { projects: [], email: "" };
    // Only projects the owner of this address confirmed (see isOwner).
    const projects = (await rows(sr.entities.Project, { client_email: email }, "-created_date", 100)).filter((p) => clientConfirmed(p)).slice(0, 50);
    const ids = projects.map((p) => p.id);
    // What each project is waiting on the client for, without loading every project in full.
    const [approvals, consultations] = ids.length
      ? await Promise.all([
          rows(sr.entities.Approval, { project_id: { $in: ids }, status: "pending", decider: "client" }, "-requested_at", 200),
          rows(sr.entities.Consultation, { project_id: { $in: ids }, status: "proposed" }, "-created_date", 100),
        ])
      : [[], []];
    return {
      email,
      projects: projects.map((project) => {
        const pending = approvals.find((a) => a.project_id === project.id);
        const consultation = consultations.find((c) => c.project_id === project.id);
        const action = pending
          ? { tab: "approvals", label: pending.kind === "quote" ? "Review your quote" : "Approve or comment on artwork" }
          : consultation
            ? { tab: "consultation", label: "Choose a consultation time" }
            : project.payment_status === "deposit_due" && !["cancelled", "on_hold"].includes(project.status)
              ? { tab: "overview", label: project.payment_terms === "full_upfront" ? "Payment due" : "Deposit due" }
              : project.status === "delivery" && ["shipped", "ready_for_pickup"].includes(project.fulfilment_status)
                ? { tab: "overview", label: project.fulfilment_status === "shipped" ? "Confirm your order arrived" : "Confirm pickup" }
                : null;
        return { ...clientProjectSummary(project), action };
      }),
    };
  });

export const getClientProject = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().min(3).max(40) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const project = await findProject(sr, { project_code: data.code });
    // Someone else's project looks exactly like a missing one.
    if (!project || !isOwner(context.user, project)) return null;
    return clientProjectView(sr, project);
  });

/* ------------------------------------------------------------------ */
/* Quote drafts                                                        */
/* ------------------------------------------------------------------ */

const quoteDraft = z.object({
  project_id: id,
  quote_id: optionalText(60),
  currency: z.enum(["USD", "CAD", "EUR", "GBP"]).optional(),
  line_items: z
    .array(
      z.object({
        description: z.string().min(1).max(300),
        quantity: z.number().min(0).max(1000000),
        pricing: z.enum(["unit", "fixed"]).optional(),
        unit_price: z.number().min(0).max(1000000).optional(),
        line_total: z.number().min(0).max(10000000).optional(),
      }),
    )
    .max(60),
  payment_terms: z.enum(PAYMENT_TERM_KEYS).optional(),
  deposit_mode: z.enum(["percent", "amount"]).optional(),
  deposit_amount: z.number().min(0).max(10000000).optional(),
  terms_reason: optionalText(1000),
  terms_approved: z.boolean().optional(),
  estimated_costs: z.object(Object.fromEntries(COST_CATEGORY_KEYS.map((k) => [k, z.number().min(0).max(10000000).optional()]))).optional(),
  margin_exception_reason: optionalText(1000),
  discount: z.number().min(0).max(10000000).optional(),
  shipping: z.number().min(0).max(10000000).optional(),
  tax: z.number().min(0).max(10000000).optional(),
  deposit_percent: z.number().min(0).max(100).optional(),
  valid_until: optionalText(10),
  lead_time: optionalText(200),
  terms: optionalText(4000),
  client_message: optionalText(2000),
  internal_notes: optionalText(4000),
  internal_cost: z.number().min(0).max(10000000).optional(),
});

// One draft per project at a time: a repeated save (or a double tap) updates that draft rather
// than creating another. Drafts are never shown to the client.
export const saveQuoteDraft = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(quoteDraft)
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await findProject(sr, { project_id: data.project_id });
    if (!project) fail(404, "Project not found");
    if (["completed", "cancelled"].includes(project.status)) return { ok: false, code: "invalid_state", message: "This project is closed." };
    const quotes = await rows(sr.entities.Quote, { project_id: project.id }, "-version", 50);
    const draft = data.quote_id ? quotes.find((q) => q.id === data.quote_id) : quotes.find((q) => q.status === "draft");
    if (data.quote_id && (!draft || draft.status !== "draft")) {
      return { ok: false, code: "stale", message: "This quote was already sent. Start a new version instead." };
    }
    const settings = await loadSettings(sr);
    const totals = quoteTotals({ ...data, line_items: data.line_items.map((l) => ({ ...l })) }, settings);
    const fields = {
      currency: data.currency || "USD",
      ...totals,
      terms_reason: data.terms_reason || "",
      terms_approved: data.terms_approved === true,
      estimated_costs: data.estimated_costs ?? {},
      margin_exception_reason: data.margin_exception_reason || "",
      valid_until: data.valid_until || null,
      lead_time: data.lead_time || "",
      terms: data.terms || "",
      client_message: data.client_message || "",
      internal_notes: data.internal_notes || "",
      // Kept for older screens and reports: the sum of the estimated costs.
      internal_cost: data.internal_cost ?? (Object.values(data.estimated_costs ?? {}).some((v) => v > 0) ? Object.values(data.estimated_costs).reduce((a, b) => a + (Number(b) || 0), 0) : null),
    };
    const quote = draft
      ? await sr.entities.Quote.update(draft.id, fields)
      : await sr.entities.Quote.create({
          project_id: project.id,
          project_code: project.project_code,
          version: (quotes.reduce((max, q) => Math.max(max, Number(q.version) || 0), 0) || 0) + 1,
          status: "draft",
          ...fields,
        });
    return { ok: true, quote };
  });

export const deleteQuoteDraft = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ quote_id: id }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const quote = await sr.entities.Quote.get(data.quote_id).catch(() => null);
    if (!quote) return { ok: true, already: true };
    if (quote.status !== "draft") return { ok: false, code: "stale", message: "Only drafts can be deleted." };
    await sr.entities.Quote.delete(quote.id);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Notifications and calendar                                          */
/* ------------------------------------------------------------------ */

export const retryNotification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id, attempts: z.number().int().min(0).optional() }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    try {
      return await retryDelivery(sr, data);
    } catch (error) {
      if (error instanceof CommandError) fail(error.status, error.message);
      throw error;
    }
  });

export const retryCalendar = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ consultation_id: id }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const consultation = await syncCalendar(sr, data.consultation_id);
    return {
      ok: consultation?.calendar_status === "created",
      calendar_status: consultation?.calendar_status ?? "",
      calendar_error: consultation?.calendar_error ?? "",
      meet_link: consultation?.meet_link ?? "",
    };
  });

export const markMessageHandled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id, status: z.enum(["new", "handled"]) }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const message = await sr.entities.StudioMessage.update(data.id, { status: data.status });
    return { ok: true, message: { id: message.id, status: message.status } };
  });

/* ------------------------------------------------------------------ */
/* Per-project creative board                                          */
/* ------------------------------------------------------------------ */

const KINDS = ["concept", "sketch", "mockup", "note", "idea"];

async function boardAccess(sr, user, project_id) {
  const project = await findProject(sr, { project_id });
  if (!project) fail(404, "Project not found");
  const studio = user?.role === "admin";
  if (!studio && !isOwner(user, project)) fail(404, "Project not found");
  return { project, studio };
}

const shareRecipient = (project) => ({
  name: project.client_name || "",
  project_code: project.project_code,
  sent_to: clientConfirmed(project) ? maskEmail(project.client_email) : "",
});

export const addProjectNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: id,
      command_id: z.string().min(8).max(80),
      kind: z.enum(KINDS),
      title: z.string().min(1).max(120),
      body: optionalText(2000),
      image_uri: optionalText(500),
      visibility: z.enum(["internal", "client"]).optional(),
      parent_id: optionalText(60),
      // Sharing with a client is deliberate: the studio's screen must echo the exact project the
      // note goes to, so a stale or mistaken screen cannot share to the wrong client.
      confirm_project_code: optionalText(40),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { project, studio } = await boardAccess(sr, context.user, data.project_id);
    if (["cancelled"].includes(project.status) && !studio) return { ok: false, code: "invalid_state", message: "This project is closed." };
    const existing = await rows(sr.entities.StudioBoardNote, { command_id: data.command_id }, undefined, 1);
    if (existing[0]) return { ok: true, replayed: true, note: { id: existing[0].id } };
    let visibility = studio ? data.visibility || "internal" : "client";
    if (studio && visibility === "client" && !data.parent_id && data.confirm_project_code !== project.project_code) {
      return { ok: false, code: "confirm_recipient", message: `Confirm sharing with ${project.client_name} (${project.project_code}).`, recipient: shareRecipient(project) };
    }
    if (data.parent_id) {
      const parent = await sr.entities.StudioBoardNote.get(data.parent_id).catch(() => null);
      if (!parent || parent.project_id !== project.id) fail(404, "Note not found");
      const parentVisibility = parent.visibility || (parent.shared ? "client" : "internal");
      if (!studio && parentVisibility !== "client") fail(404, "Note not found");
      visibility = parentVisibility; // a comment is seen by whoever sees the note it answers
    }
    if (data.image_uri) {
      const holders = await rows(sr.entities.StudioBoardNote, { image_uri: data.image_uri }, undefined, 5);
      if (holders.some((n) => n.project_id !== project.id)) fail(409, "That image belongs to another project.");
    }
    const note = await sr.entities.StudioBoardNote.create({
      kind: data.kind,
      title: data.title,
      body: data.body || "",
      image_uri: data.image_uri || "",
      project_id: project.id,
      project_code: project.project_code,
      shared: false, // never on the general shared board
      visibility,
      author_role: studio ? "studio" : "client",
      author_email: String(context.user.email ?? "").toLowerCase(),
      author_name: studio ? context.user.full_name || "ORA studio" : project.client_name,
      parent_id: data.parent_id || "",
      command_id: data.command_id,
    });
    return { ok: true, note: { id: note.id } };
  });

export const updateProjectNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id,
      title: optionalText(120),
      body: z.string().max(2000).optional(),
      kind: z.enum(KINDS).optional(),
      visibility: z.enum(["internal", "client"]).optional(),
      updated_date: optionalText(40),
      confirm_project_code: optionalText(40),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const note = await sr.entities.StudioBoardNote.get(data.id).catch(() => null);
    if (!note || !note.project_id) fail(404, "Note not found");
    const { project, studio } = await boardAccess(sr, context.user, note.project_id);
    const mine = String(note.author_email ?? "").toLowerCase() === String(context.user.email ?? "").toLowerCase();
    if (!studio && !(mine && note.author_role === "client")) fail(404, "Note not found");
    if (studio && data.visibility === "client" && note.visibility !== "client" && !note.parent_id && data.confirm_project_code !== project.project_code) {
      return { ok: false, code: "confirm_recipient", message: `Confirm sharing with ${project.client_name} (${project.project_code}).`, recipient: shareRecipient(project) };
    }
    // Someone else saved this note after it was loaded here: keep their text, report the clash.
    if (data.updated_date && note.updated_date && data.updated_date !== note.updated_date) {
      return { ok: false, code: "stale", message: "This note changed since you opened it. Your text is kept below; reload to merge.", note };
    }
    const patch = {};
    if (data.title) patch.title = data.title;
    if (data.body !== undefined) patch.body = data.body;
    if (data.kind) patch.kind = data.kind;
    if (studio && data.visibility && !note.parent_id) patch.visibility = data.visibility;
    const updated = await sr.entities.StudioBoardNote.update(note.id, patch);
    return { ok: true, note: { id: updated.id, updated_date: updated.updated_date, visibility: updated.visibility } };
  });

export const deleteProjectNote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const note = await sr.entities.StudioBoardNote.get(data.id).catch(() => null);
    if (!note) return { ok: true, already: true };
    if (!note.project_id) fail(404, "Note not found");
    const { studio } = await boardAccess(sr, context.user, note.project_id);
    const mine = String(note.author_email ?? "").toLowerCase() === String(context.user.email ?? "").toLowerCase();
    if (!studio && !(mine && note.author_role === "client")) fail(404, "Note not found");
    const replies = await rows(sr.entities.StudioBoardNote, { parent_id: note.id }, undefined, 100);
    // A client removing their own note never deletes the studio's replies: the note is blanked
    // and marked removed, and the conversation stays.
    if (!studio && replies.some((r) => r.author_role === "studio")) {
      await sr.entities.StudioBoardNote.update(note.id, { title: "Removed by the client", body: "", image_uri: "", removed_at: new Date().toISOString(), removed_by: String(context.user.email ?? "").toLowerCase() });
      return { ok: true, removed: true };
    }
    for (const reply of replies) await sr.entities.StudioBoardNote.delete(reply.id);
    await sr.entities.StudioBoardNote.delete(note.id);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Claim links                                                         */
/* ------------------------------------------------------------------ */

export const claimProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ token: z.string().min(10).max(80) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    return redeemClaim(sr, { token: data.token, user: context.user });
  });

/* ------------------------------------------------------------------ */
/* Reorders                                                            */
/* ------------------------------------------------------------------ */

// A new project from a completed one: the same garments, decoration, delivery preference and the
// approved artwork, at today's pricing (it starts at "inquiry received" and is quoted afresh).
// The client may start one from their own completed project; the studio from any.
export const createReorder = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: id,
      command_id: z.string().min(8).max(80),
      quantity: z.number().int().min(1).max(100000).optional(),
      requested_date: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
      note: optionalText(2000),
      origin: optionalText(200),
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const source = await findProject(sr, { project_id: data.project_id });
    const studio = context.user?.role === "admin";
    if (!source || (!studio && !isOwner(context.user, source))) fail(404, "Project not found");
    if (source.status !== "completed") return { ok: false, code: "invalid_state", message: "Only a completed project can be reordered." };
    const existing = await rows(sr.entities.Project, { idempotency_key: `reorder-${data.command_id}` }, undefined, 1);
    if (existing[0]) return { ok: true, replayed: true, project_code: existing[0].project_code };

    const settings = await loadSettings(sr);
    const code = await nextProjectCode(sr);
    const at = new Date().toISOString();
    const by = String(context.user.email ?? "").toLowerCase();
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
      quantity_range: qty ? `${qty}` : source.quantity_range || "",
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
      next_action_due: new Date(Date.now() + 86400000).toISOString(),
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
        actor_name: studio ? context.user.full_name || "ORA studio" : source.client_name,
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
      due_date: new Date(Date.now() + 86400000).toISOString(),
      priority: "high",
      status: "open",
    });
    if (!studio) {
      const origin = resolveOrigin(data.origin);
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
  });

/* ------------------------------------------------------------------ */
/* Finance report (internal)                                           */
/* ------------------------------------------------------------------ */

export const getFinanceReport = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ from: optionalText(10), to: optionalText(10) }).optional())
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const [projectPage, quotes, payments, costs, orders, settings] = await Promise.all([
      sr.entities.Project.list({ sort: "-created_date", limit: 500 }),
      rows(sr.entities.Quote, { status: "accepted" }, "-responded_at", 500),
      rows(sr.entities.ProjectPayment, {}, "-created_date", 2000),
      rows(sr.entities.ProjectCost, {}, "-created_date", 2000),
      rows(sr.entities.SupplierOrder, {}, "-created_date", 1000),
      loadSettings(sr),
    ]);
    const projects = Array.isArray(projectPage) ? projectPage : (projectPage?.items ?? []);
    const by = (list, key = "project_id") => list.reduce((m, x) => (m.get(x[key]) ? m.get(x[key]).push(x) : m.set(x[key], [x]), m), new Map());
    const pay = by(payments), cost = by(costs), ord = by(orders), acc = new Map(quotes.map((q) => [q.project_id, q]));
    const from = data?.from || "";
    const to = data?.to || "";
    const rowsOut = [];
    for (const p of projects) {
      const acceptedQuote = acc.get(p.id) ?? null;
      const ledger = pay.get(p.id) ?? [];
      if (!acceptedQuote && !ledger.length) continue;
      const day = String(acceptedQuote?.responded_at || p.submitted_at || p.created_date).slice(0, 10);
      if ((from && day < from) || (to && day > to)) continue;
      const f = financeSummary(p, { acceptedQuote, payments: ledger }, settings);
      const pr = profitability({ project: p, acceptedQuote, payments: ledger, costs: cost.get(p.id) ?? [], supplierOrders: ord.get(p.id) ?? [] }, settings);
      rowsOut.push({
        project_code: p.project_code,
        title: p.title,
        client_name: p.client_name,
        organization_name: p.organization_name || "",
        status: p.status,
        archived: !!p.archived_at,
        accepted_on: day,
        terms: f.terms,
        approved_total: f.approved_total,
        paid: f.net_paid,
        refunded: f.refunded,
        credited: f.credited,
        balance_due: f.balance_due,
        payment_status: f.status,
        overdue: f.overdue,
        revenue: pr.revenue,
        total_cost: pr.total_cost,
        gross_profit: pr.gross_profit,
        gross_margin: pr.gross_margin,
        below_target: pr.below_target,
        exception_reason: pr.exception_reason,
        costs_recorded: pr.total_cost > 0,
      });
    }
    const sum = (key, list = rowsOut) => Math.round(list.reduce((s, r) => s + (Number(r[key]) || 0), 0) * 100) / 100;
    const withCosts = rowsOut.filter((r) => r.costs_recorded && r.status !== "cancelled");
    const revenue = sum("revenue", withCosts);
    const profit = sum("gross_profit", withCosts);
    return {
      policy: policyFrom(settings),
      totals: {
        projects: rowsOut.length,
        approved_total: sum("approved_total"),
        collected: sum("paid"),
        refunded: sum("refunded"),
        outstanding: sum("balance_due"),
        revenue_with_costs: revenue,
        cost_with_costs: sum("total_cost", withCosts),
        gross_profit: profit,
        gross_margin: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : null,
        below_target: rowsOut.filter((r) => r.below_target).length,
        missing_costs: rowsOut.filter((r) => !r.costs_recorded && ["production", "quality_inspection", "delivery", "completed"].includes(r.status)).length,
      },
      rows: rowsOut,
    };
  });
