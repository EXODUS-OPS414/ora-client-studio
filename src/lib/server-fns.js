import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { optionalUser, requireUser } from "@/lib/auth-middleware";
import { loadSettings, addBusinessHours, requireAdmin, sendAndLog, emailSafeText } from "@/lib/studio-core.server";
import { isOwner } from "@/lib/workflow.server";
import { guardSubmission } from "@/lib/submission-guard.server";
import { QUALIFICATION_VALUES } from "@/features/intake/qualification";

const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));
const emailField = z
  .string()
  .min(3)
  .max(160)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address");

/* ------------------------------------------------------------------ */
/* Public: message the studio                                          */
/* ------------------------------------------------------------------ */

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export const sendStudioMessage = createServerFn({ method: "POST" })
  .middleware([optionalUser])
  .validator(
    z.object({
      name: z.string().min(2).max(120),
      email: emailField,
      message: z.string().min(4).max(2000),
      project_code: optionalText(40),
      honeypot: optionalText(0),
      origin: optionalText(200),
    }),
  )
  .handler(async ({ data, context }) => {
    if (data.honeypot) {
      setResponseStatus(400);
      throw Object.assign(new Error("Message rejected"), { status: 400 });
    }
    const sr = context.getBase44().asServiceRole;
    const { emailsHeld } = await guardSubmission(sr, "message", { contact: data.email });
    const settings = await loadSettings(sr);

    // A project reference is attached only when the signed-in sender owns that project. A code
    // typed or passed by anyone else stays in the text as "mentioned", never as a link to the
    // project, so a stranger cannot attach messages to another client's project.
    const typedCode = String(data.project_code ?? "").trim().toUpperCase();
    let project = null;
    if (typedCode && context.user) {
      const matches = await sr.entities.Project.filter({ project_code: typedCode });
      const found = Array.isArray(matches) ? matches[0] : matches?.items?.[0];
      if (found && isOwner(context.user, found)) project = found;
    }
    const senderEmail = data.email.trim().toLowerCase();
    const verified = !!context.user && String(context.user.email ?? "").toLowerCase() === senderEmail;
    const reference = project
      ? `\nProject: ${project.project_code}`
      : typedCode
        ? `\nProject mentioned (not verified): ${typedCode}`
        : "";
    const sender = `${data.name} <${data.email}>${verified ? " (signed in)" : " (not signed in: email unverified)"}`;

    const record = await sr.entities.StudioMessage.create({
      name: data.name.trim(),
      email: senderEmail,
      message: data.message.trim(),
      project_code: project ? project.project_code : "",
      status: "new",
    });

    await sr.entities.StudioTask.create({
      title: `Reply to studio message — ${data.name}`,
      notes: `${data.message}\n\nFrom: ${sender}${reference}`,
      assignee_email: settings.default_owner_email || settings.studio_email || "",
      due_date: addBusinessHours(settings.response_hours),
      priority: "normal",
      status: "open",
      ...(project ? { project_id: project.id, project_code: project.project_code } : {}),
    });

    if (settings.studio_email) {
      await sendAndLog(sr, {
        hold: emailsHeld,
        to: settings.studio_email,
        subject: `Studio message from ${emailSafeText(data.name, 80, "a visitor")}`,
        // Visitor text is escaped: the studio inbox renders this body as HTML.
        body: escapeHtml(`${data.message}\n\nFrom: ${sender}${reference}`).replace(/\n/g, "<br>"),
        event: "studio_message_email",
        project: { id: project?.id ?? "", project_code: project?.project_code ?? "" },
      });
    }

    return { id: record.id };
  });

/* Client portal functions live in workflow-fns.js (client-safe views only). */

/* ------------------------------------------------------------------ */
/* Studio (admin only)                                                 */
/* ------------------------------------------------------------------ */

export const studioUpdateProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(3).max(60),
      status: optionalText(40),
      priority: optionalText(20),
      owner_email: optionalText(160),
      owner_name: optionalText(120),
      next_action: optionalText(300),
      next_action_due: optionalText(40),
      confirmed_delivery: optionalText(40),
      internal_notes: optionalText(4000),
      actor_name: optionalText(120),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.id);
    // Status moves only through the workflow's guarded, recorded actions (workflow-fns.js).
    if (data.status && data.status !== project.status) {
      setResponseStatus(409);
      throw Object.assign(new Error("Change the status with the project's actions, so the change is checked and recorded."), { status: 409 });
    }

    const patch = {};
    for (const key of [
      "priority",
      "owner_email",
      "owner_name",
      "next_action",
      "next_action_due",
      "confirmed_delivery",
      "internal_notes",
    ]) {
      if (data[key] !== undefined) patch[key] = data[key];
    }
    if (patch.confirmed_delivery === "") patch.confirmed_delivery = null;
    if (patch.next_action_due === "") patch.next_action_due = null;

    const updated = await sr.entities.Project.update(project.id, patch);

    return { project: updated };
  });

/**
 * Records the studio's decision when it disagrees with the computed qualification. The original
 * recommendation is preserved, the reason is required, and production status is never touched.
 */
export const studioOverrideQualification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().min(3).max(60),
      qualification: z.enum(QUALIFICATION_VALUES),
      reason: z.string().trim().min(4).max(500),
      next_action: optionalText(300),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.id);
    const original = project.qualification_original || project.qualification || "";
    const updated = await sr.entities.Project.update(project.id, {
      qualification: data.qualification,
      qualification_original: original,
      qualification_override_reason: data.reason,
      qualification_overridden_by: context.user.email,
      qualification_overridden_at: new Date().toISOString(),
      ...(data.next_action ? { next_action: data.next_action } : {}),
      manual_review_required: false,
    });
    await sr.entities.ProjectActivity.create({
      project_id: project.id,
      project_code: project.project_code,
      type: "note",
      title: "Qualification overridden",
      body: `${original || "No recommendation"} → ${data.qualification}. Reason: ${data.reason}`,
      actor_name: context.user.full_name || context.user.email,
      visible_to_client: false,
    });
    return { project: updated };
  });

export const studioPostUpdate = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string().min(3).max(60),
      message: z.string().min(2).max(2000),
      visible_to_client: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const activity = await sr.entities.ProjectActivity.create({
      project_id: project.id,
      project_code: project.project_code,
      type: data.visible_to_client === false ? "note" : "client_update",
      title: data.visible_to_client === false ? "Internal note" : "Update from the studio",
      body: data.message,
      actor_name: context.user.full_name || "ORA studio",
      visible_to_client: data.visible_to_client !== false,
    });
    return { activity };
  });

export const studioCreateTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: optionalText(60),
      project_code: optionalText(40),
      title: z.string().min(2).max(200),
      notes: optionalText(2000),
      assignee_email: optionalText(160),
      due_date: optionalText(40),
      priority: z.enum(["normal", "high", "urgent"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const task = await sr.entities.StudioTask.create({
      project_id: data.project_id || "",
      project_code: data.project_code || "",
      title: data.title,
      notes: data.notes || "",
      assignee_email: data.assignee_email || "",
      due_date: data.due_date || null,
      priority: data.priority || "normal",
      status: "open",
    });
    return { task };
  });

export const studioUpdateTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60), status: z.enum(["open", "done"]) }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const task = await sr.entities.StudioTask.update(data.id, {
      status: data.status,
      completed_date: data.status === "done" ? new Date().toISOString() : null,
    });
    return { task };
  });

// Retrying a failed email goes through retryNotification (workflow-fns.js): it resends the exact
// stored message once. The former studioRetryNotification re-rendered an inquiry confirmation
// whatever had failed, so it was removed.

export const studioUpdateSettings = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: optionalText(60),
      studio_email: optionalText(160),
      response_hours: z.number().min(1).max(240).optional(),
      business_hours: optionalText(160),
      intake_open: z.boolean().optional(),
      default_owner_email: optionalText(160),
      delivery_buffer_days: z.number().min(0).max(180).optional(),
      intake_closed_message: optionalText(300),
      // Payment policy: the standard deposit, the margin target and whether net terms may be
      // approved at all. Per-project exceptions still need a reason and an approval.
      default_deposit_percent: z.number().min(0).max(100).optional(),
      target_gross_margin: z.number().min(0).max(95).optional(),
      net_terms_enabled: z.boolean().optional(),
      studio_phone: optionalText(40),
      // Production guidelines: qualification thresholds the studio owns. Never pricing.
      guideline_embroidery: z.number().min(0).max(1000).optional(),
      guideline_printing: z.number().min(0).max(1000).optional(),
      guideline_dtf: z.number().min(0).max(1000).optional(),
      guideline_outerwear: z.number().min(0).max(1000).optional(),
      guideline_sample: z.number().min(0).max(1000).optional(),
      guideline_design: z.number().min(0).max(1000).optional(),
      // Consultation booking: draft defaults the studio confirms before a link is ever created.
      consultation_enabled: z.boolean().optional(),
      consultation_duration_minutes: z.number().min(10).max(240).optional(),
      consultation_buffer_minutes: z.number().min(0).max(120).optional(),
      consultation_min_notice_hours: z.number().min(0).max(336).optional(),
      consultation_horizon_days: z.number().min(1).max(90).optional(),
      consultation_weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
      consultation_day_start: optionalText(5),
      consultation_day_end: optionalText(5),
      consultation_timezone: optionalText(64),
      consultation_invite_expiry_days: z.number().min(1).max(60).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const patch = { ...data };
    delete patch.id;

    if (data.id) {
      const updated = await sr.entities.StudioSetting.update(data.id, patch);
      return { settings: updated };
    }
    const created = await sr.entities.StudioSetting.create(patch);
    return { settings: created };
  });

export const studioUpdateMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60), status: z.enum(["new", "handled"]) }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const message = await sr.entities.StudioMessage.update(data.id, { status: data.status });
    return { message };
  });