// Server functions for the project workflow: the studio's and the client's commands, the queue
// workload, project views, quote drafts, per-project boards and notification retries.
// Rules live in workflow-model.js; execution in workflow.server.js.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { COMMANDS, QUEUE_KEYS, QUEUES, quoteTotals } from "@/lib/workflow-model";
import { requireAdmin } from "@/lib/studio-core.server";
import {
  CommandError,
  clientProjectSummary,
  clientProjectView,
  computeWorkload,
  findProject,
  isOwner,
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
  record_payment: z.object({ payment_note: text(1000), amount: z.number().min(0).max(10000000).optional() }),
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

const CLIENT_ALLOWED = new Set([...Object.keys(COMMANDS).filter((name) => COMMANDS[name].actor === "client"), "add_files"]);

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
    const projects = await rows(sr.entities.Project, { client_email: email }, "-created_date", 50);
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
    .array(z.object({ description: z.string().min(1).max(300), quantity: z.number().min(0).max(1000000), unit_price: z.number().min(0).max(1000000) }))
    .max(60),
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
    const totals = quoteTotals({ ...data, line_items: data.line_items.map((l) => ({ ...l })) });
    const fields = {
      currency: data.currency || "USD",
      ...totals,
      valid_until: data.valid_until || null,
      lead_time: data.lead_time || "",
      terms: data.terms || "",
      client_message: data.client_message || "",
      internal_notes: data.internal_notes || "",
      internal_cost: data.internal_cost ?? null,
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
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const { project, studio } = await boardAccess(sr, context.user, data.project_id);
    if (["cancelled"].includes(project.status) && !studio) return { ok: false, code: "invalid_state", message: "This project is closed." };
    const existing = await rows(sr.entities.StudioBoardNote, { command_id: data.command_id }, undefined, 1);
    if (existing[0]) return { ok: true, replayed: true, note: { id: existing[0].id } };
    let visibility = studio ? data.visibility || "internal" : "client";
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
    }),
  )
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const note = await sr.entities.StudioBoardNote.get(data.id).catch(() => null);
    if (!note || !note.project_id) fail(404, "Note not found");
    const { studio } = await boardAccess(sr, context.user, note.project_id);
    const mine = String(note.author_email ?? "").toLowerCase() === String(context.user.email ?? "").toLowerCase();
    if (!studio && !(mine && note.author_role === "client")) fail(404, "Note not found");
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
    for (const reply of replies) await sr.entities.StudioBoardNote.delete(reply.id);
    await sr.entities.StudioBoardNote.delete(note.id);
    return { ok: true };
  });
