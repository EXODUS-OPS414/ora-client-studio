import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { optionalUser, requireUser } from "@/lib/auth-middleware";
import { PURPOSE_LABEL } from "@/lib/intakeOptions";
import {
  loadSettings,
  addBusinessHours,
  resolveOrigin,
  requireAdmin,
  sendAndLog,
  emailFirstName,
  emailProjectTitle,
  emailSafeText,
} from "@/lib/studio-core.server";
import { isOwner } from "@/lib/workflow.server";
import { guardSubmission } from "@/lib/submission-guard.server";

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

export const studioRetryNotification = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ project_id: z.string().min(3).max(60), origin: optionalText(200) }))
  .handler(async ({ data, context }) => {
    requireAdmin(context.user);
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);
    const settings = await loadSettings(sr);
    const origin = resolveOrigin(data.origin);

    const result = await sendAndLog(sr, {
      to: (project.client_email || "").toLowerCase(),
      template_name: "InquiryConfirmation",
      variables: {
        first_name: emailFirstName(project.client_name),
        project_code: project.project_code,
        project_title: emailProjectTitle(project.title),
        purpose: PURPOSE_LABEL[project.purpose] ?? project.purpose,
        garments: (project.garment_categories ?? []).join(", ") || "To be confirmed with the studio",
        quantity: project.quantity_range || "To be confirmed",
        timeline: project.target_date || "Flexible",
        response_window: `within ${settings.response_hours} business hours`,
        business_hours: settings.business_hours,
        portal_url: origin ? `${origin}/projects` : "",
        app_name: "ORA Collective Studios",
      },
      event: "inquiry_confirmation_email_retry",
      project,
    });

    await sr.entities.Project.update(project.id, {
      email_status: result.status === "sent" ? "sent" : "failed",
    });

    return { status: result.status, message: result.message ?? "" };
  });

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
