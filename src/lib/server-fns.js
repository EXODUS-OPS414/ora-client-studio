import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { INVOLVEMENT_LABEL, PURPOSE_LABEL } from "@/lib/intakeOptions";

/* ------------------------------------------------------------------ */
/* Shared helpers (run server-side only, inside handlers)              */
/* ------------------------------------------------------------------ */

const STUDIO_EMAIL = "info@oracollectivestudios.com";

const DEFAULT_SETTINGS = {
  studio_email: STUDIO_EMAIL,
  response_hours: 24,
  business_hours: "Monday to Friday, 9am – 5pm",
  intake_open: true,
  default_owner_email: STUDIO_EMAIL,
  delivery_buffer_days: 14,
  intake_closed_message: "",
};

async function loadSettings(sr) {
  const rows = await sr.entities.StudioSetting.list();
  return { ...DEFAULT_SETTINGS, ...(rows[0] ?? {}) };
}

function addBusinessHours(hours) {
  const date = new Date();
  date.setHours(date.getHours() + (Number(hours) || 24));
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

function resolveOrigin(fallback) {
  try {
    const request = getRequest();
    const url = new URL(request.url);
    const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
    return host ? `${proto}://${host}` : url.origin;
  } catch {
    return fallback || "";
  }
}

function requireAdmin(user) {
  if (!user || user.role !== "admin") {
    setResponseStatus(403);
    throw Object.assign(new Error("Studio administrator access required"), { status: 403 });
  }
}

function buildBrief(p) {
  const parts = [`Purpose — ${PURPOSE_LABEL[p.purpose] ?? p.purpose}`];
  if (p.involvement) parts.push(`Involvement — ${INVOLVEMENT_LABEL[p.involvement] ?? p.involvement}`);
  if (p.garment_categories?.length) parts.push(`Garments — ${p.garment_categories.join(", ")}`);
  if (p.quantity_range) parts.push(`Quantity — ${p.quantity_range}`);
  if (p.target_date)
    parts.push(`Requested date — ${p.target_date}${p.date_flexibility ? ` (${p.date_flexibility})` : ""}`);
  if (p.budget_range) parts.push(`Budget — ${p.budget_range}`);
  if (p.artwork_status) parts.push(`Artwork — ${p.artwork_status}`);
  if (p.work_environment) parts.push(`Work environment — ${p.work_environment}`);
  if (p.development_stage) parts.push(`Development stage — ${p.development_stage}`);
  if (p.creative_deliverables?.length) parts.push(`Deliverables — ${p.creative_deliverables.join(", ")}`);
  if (p.intended_use) parts.push(`Intended use — ${p.intended_use}`);
  if (p.reorder_reference) parts.push(`Prior project reference — ${p.reorder_reference}`);
  if (p.special_requirements) parts.push(`Special requirements — ${p.special_requirements}`);
  return parts.join("\n");
}

async function logAutomation(sr, { event, status, message, project, recipient }) {
  await sr.entities.AutomationLog.create({
    event,
    status,
    message: String(message ?? "").slice(0, 500),
    project_id: project?.id ?? "",
    project_code: project?.project_code ?? "",
    recipient: recipient ?? "",
    attempts: 1,
    last_attempt: new Date().toISOString(),
  });
}

async function sendAndLog(sr, { to, template_name, variables, event, project, subject, body }) {
  if (!to) return { status: "failed", message: "No recipient configured" };
  try {
    const payload = template_name ? { to, template_name, variables } : { to, subject, body };
    const result = await sr.integrations.Core.SendEmail(payload);
    if (result && result.success === false) {
      const reason = result.message || result.reason || "Email refused by provider";
      await logAutomation(sr, { event, status: "failed", message: reason, project, recipient: to });
      return { status: "failed", message: reason };
    }
    await logAutomation(sr, { event, status: "success", message: "Handed to email provider", project, recipient: to });
    return { status: "sent" };
  } catch (error) {
    const reason = String(error?.message ?? error).slice(0, 300);
    await logAutomation(sr, { event, status: "failed", message: reason, project, recipient: to });
    return { status: "failed", message: reason };
  }
}

async function nextProjectCode(sr) {
  const year = new Date().getFullYear();
  const total = await sr.entities.Project.count({});
  for (let i = 1; i <= 25; i += 1) {
    const code = `ORA-${year}-${String(total + i).padStart(4, "0")}`;
    const clash = await sr.entities.Project.filter({ project_code: code });
    if (!clash.length) return code;
  }
  return `ORA-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
}

const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));
const emailField = z
  .string()
  .min(3)
  .max(160)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address");

/* ------------------------------------------------------------------ */
/* Public: project intake                                              */
/* ------------------------------------------------------------------ */

const inquirySchema = z.object({
  idempotency_key: z.string().min(8).max(64),
  purpose: z.enum(["uniforms", "merchandise", "brand_development", "creative_design", "reorder", "guidance", "other"]),
  involvement: z.enum(["decided", "guided", "ora_led"]).optional().or(z.literal("")),
  title: optionalText(120),
  description: optionalText(4000),
  garment_categories: z.array(z.string().max(60)).max(12).optional(),
  quantity_range: optionalText(40),
  target_date: optionalText(20),
  date_flexibility: optionalText(40),
  budget_range: optionalText(60),
  artwork_status: optionalText(80),
  work_environment: optionalText(80),
  development_stage: optionalText(80),
  creative_deliverables: z.array(z.string().max(60)).max(10).optional(),
  intended_use: optionalText(200),
  special_requirements: optionalText(2000),
  reorder_reference: optionalText(80),
  client_name: z.string().min(2).max(120),
  client_email: emailField,
  client_phone: optionalText(40),
  organization_name: optionalText(160),
  website: optionalText(200),
  preferred_contact: optionalText(40),
  files: z
    .array(
      z.object({
        file_uri: z.string().min(3).max(500),
        file_name: z.string().min(1).max(200),
        file_type: z.string().max(120),
        kind: z.enum(["logo", "inspiration", "document"]).optional(),
      }),
    )
    .max(6)
    .optional(),
  intake_seconds: z.number().int().min(0).max(86400).optional(),
  honeypot: optionalText(0),
  origin: optionalText(200),
});

export const submitInquiry = createServerFn({ method: "POST" })
  .validator(inquirySchema)
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const settings = await loadSettings(sr);

    if (settings.intake_open === false) {
      setResponseStatus(423);
      throw Object.assign(new Error(settings.intake_closed_message || "Intake is temporarily closed"), {
        status: 423,
      });
    }
    if (data.honeypot) {
      setResponseStatus(400);
      throw Object.assign(new Error("Submission rejected"), { status: 400 });
    }

    const existing = await sr.entities.Project.filter({ idempotency_key: data.idempotency_key });
    if (existing.length) {
      return {
        id: existing[0].id,
        project_code: existing[0].project_code,
        email_status: existing[0].email_status,
        duplicate: true,
        response_hours: settings.response_hours,
        business_hours: settings.business_hours,
      };
    }

    const email = data.client_email.trim().toLowerCase();
    const orgName = (data.organization_name || "").trim();

    let organizationId = "";
    if (orgName) {
      const matches = await sr.entities.Organization.filter({ name: orgName });
      if (matches.length) {
        organizationId = matches[0].id;
      } else {
        const org = await sr.entities.Organization.create({
          name: orgName,
          website: data.website || "",
          primary_contact_name: data.client_name,
          primary_contact_email: email,
          primary_contact_phone: data.client_phone || "",
          status: "prospect",
        });
        organizationId = org.id;
        await sr.entities.OrganizationMember.create({
          organization_id: org.id,
          organization_name: orgName,
          full_name: data.client_name,
          email,
          role: "organization_owner",
          status: "active",
        });
      }
    }

    const projectCode = await nextProjectCode(sr);
    const title =
      (data.title || "").trim() || `${orgName || data.client_name} — ${PURPOSE_LABEL[data.purpose] ?? "Project"}`;
    const dueDate = addBusinessHours(settings.response_hours);
    const nextAction = "Review inquiry and confirm scope";
    const owner = settings.default_owner_email || settings.studio_email || "";

    const project = await sr.entities.Project.create({
      project_code: projectCode,
      title,
      purpose: data.purpose,
      involvement: data.involvement || "",
      status: "inquiry_received",
      priority: "normal",
      organization_id: organizationId,
      organization_name: orgName,
      client_name: data.client_name.trim(),
      client_email: email,
      client_phone: data.client_phone || "",
      preferred_contact: data.preferred_contact || "",
      website: data.website || "",
      description: data.description || "",
      garment_categories: data.garment_categories ?? [],
      quantity_range: data.quantity_range || "",
      target_date: data.target_date || null,
      date_flexibility: data.date_flexibility || "",
      budget_range: data.budget_range || "",
      artwork_status: data.artwork_status || "",
      work_environment: data.work_environment || "",
      development_stage: data.development_stage || "",
      creative_deliverables: data.creative_deliverables ?? [],
      intended_use: data.intended_use || "",
      special_requirements: data.special_requirements || "",
      reorder_reference: data.reorder_reference || "",
      internal_notes: "",
      owner_email: owner,
      owner_name: "",
      next_action: nextAction,
      next_action_due: dueDate,
      submitted_at: new Date().toISOString(),
      intake_seconds: data.intake_seconds ?? 0,
      file_count: data.files?.length ?? 0,
      email_status: "pending",
      idempotency_key: data.idempotency_key,
    });

    const brief = buildBrief(data);
    await sr.entities.Project.update(project.id, { client_summary: brief });

    const categories = data.garment_categories ?? [];
    if (categories.length) {
      await sr.entities.ProjectLineItem.bulkCreate(
        categories.map((garment, index) => ({
          project_id: project.id,
          project_code: projectCode,
          garment_category: garment,
          quantity: data.quantity_range || "",
          notes: "",
          sort_order: index,
        })),
      );
    }

    if (data.files?.length) {
      await sr.entities.ProjectFile.bulkCreate(
        data.files.map((file) => ({
          project_id: project.id,
          project_code: projectCode,
          file_uri: file.file_uri,
          file_name: file.file_name,
          file_type: file.file_type,
          kind: file.kind || "logo",
          uploaded_by_name: data.client_name,
        })),
      );
    }

    await sr.entities.ProjectActivity.create({
      project_id: project.id,
      project_code: projectCode,
      type: "submission",
      title: "Project request submitted",
      body: brief,
      actor_name: data.client_name,
      visible_to_client: true,
    });

    await sr.entities.StudioTask.create({
      project_id: project.id,
      project_code: projectCode,
      title: `Review new inquiry — ${title}`,
      notes: `Requested date: ${data.target_date || "flexible"}. Quantity: ${data.quantity_range || "not specified"}.`,
      assignee_email: owner,
      due_date: dueDate,
      priority: "high",
      status: "open",
    });

    const origin = resolveOrigin(data.origin);
    const responseWindow = `within ${settings.response_hours} business hours`;

    const clientEmail = await sendAndLog(sr, {
      to: email,
      template_name: "InquiryConfirmation",
      variables: {
        first_name: data.client_name.split(" ")[0] || data.client_name,
        project_code: projectCode,
        project_title: title,
        purpose: PURPOSE_LABEL[data.purpose] ?? data.purpose,
        garments: categories.join(", ") || "To be confirmed with the studio",
        quantity: data.quantity_range || "To be confirmed",
        timeline: data.target_date || "Flexible",
        response_window: responseWindow,
        business_hours: settings.business_hours,
        portal_url: origin ? `${origin}/projects` : "",
        app_name: "ORA Collective Studios",
      },
      event: "inquiry_confirmation_email",
      project,
    });

    if (settings.studio_email) {
      await sendAndLog(sr, {
        to: settings.studio_email,
        template_name: "StudioInquiryAlert",
        variables: {
          project_code: projectCode,
          project_title: title,
          client_name: data.client_name,
          organization: orgName || "Individual client",
          email,
          phone: data.client_phone || "Not provided",
          purpose: PURPOSE_LABEL[data.purpose] ?? data.purpose,
          garments: categories.join(", ") || "Not specified",
          quantity: data.quantity_range || "Not specified",
          timeline: data.target_date || "Flexible",
          budget: data.budget_range || "Not provided",
          summary: brief,
          studio_url: origin ? `${origin}/studio/projects/${projectCode}` : "",
          app_name: "ORA Collective Studios",
        },
        event: "studio_inquiry_alert_email",
        project,
      });
    } else {
      await logAutomation(sr, {
        event: "studio_inquiry_alert_email",
        status: "failed",
        message: "No studio notification email configured in Studio settings",
        project,
        recipient: "",
      });
    }

    const emailStatus = clientEmail.status === "sent" ? "sent" : "failed";
    await sr.entities.Project.update(project.id, { email_status: emailStatus });

    return {
      id: project.id,
      project_code: projectCode,
      email_status: emailStatus,
      email_message: clientEmail.status === "sent" ? "" : clientEmail.message,
      response_hours: settings.response_hours,
      business_hours: settings.business_hours,
      duplicate: false,
    };
  });

/* ------------------------------------------------------------------ */
/* Public: message the studio                                          */
/* ------------------------------------------------------------------ */

export const sendStudioMessage = createServerFn({ method: "POST" })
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
    const settings = await loadSettings(sr);

    const record = await sr.entities.StudioMessage.create({
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      message: data.message.trim(),
      project_code: data.project_code || "",
      status: "new",
    });

    await sr.entities.StudioTask.create({
      title: `Reply to studio message — ${data.name}`,
      notes: `${data.message}\n\nFrom: ${data.name} <${data.email}>${
        data.project_code ? `\nProject: ${data.project_code}` : ""
      }`,
      assignee_email: settings.default_owner_email || settings.studio_email || "",
      due_date: addBusinessHours(settings.response_hours),
      priority: "normal",
      status: "open",
    });

    if (settings.studio_email) {
      await sendAndLog(sr, {
        to: settings.studio_email,
        subject: `Studio message from ${data.name}`,
        body: `${data.message}\n\nFrom: ${data.name} <${data.email}>${
          data.project_code ? `\nProject: ${data.project_code}` : ""
        }`,
        event: "studio_message_email",
        project: { id: "", project_code: data.project_code || "" },
      });
    }

    return { id: record.id };
  });

/* ------------------------------------------------------------------ */
/* Client portal                                                       */
/* ------------------------------------------------------------------ */

const projectSummary = (p) => ({
  id: p.id,
  project_code: p.project_code,
  title: p.title,
  status: p.status,
  purpose: p.purpose,
  next_action: p.next_action,
  next_action_due: p.next_action_due,
  target_date: p.target_date,
  confirmed_delivery: p.confirmed_delivery,
  submitted_at: p.submitted_at,
  organization_name: p.organization_name,
  quantity_range: p.quantity_range,
  garment_categories: p.garment_categories ?? [],
});

export const getMyProjects = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const email = (context.user.email || "").toLowerCase();
    const page = await sr.entities.Project.filter({ client_email: email }, { sort: "-created_date", limit: 50 });
    return { projects: (page.items ?? []).map(projectSummary), email };
  });

export const getMyProject = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().min(3).max(40) }))
  .middleware([requireUser])
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const matches = await sr.entities.Project.filter({ project_code: data.code });
    const project = matches[0];
    if (!project) return null;

    const email = (context.user.email || "").toLowerCase();
    const isOwner = (project.client_email || "").toLowerCase() === email;
    if (!isOwner && context.user.role !== "admin") {
      setResponseStatus(403);
      throw Object.assign(new Error("You do not have access to this project"), { status: 403 });
    }

    const [items, files, updates] = await Promise.all([
      sr.entities.ProjectLineItem.filter({ project_id: project.id }, { sort: "sort_order", limit: 50 }),
      sr.entities.ProjectFile.filter({ project_id: project.id }, { limit: 20 }),
      sr.entities.ProjectActivity.filter(
        { project_id: project.id, visible_to_client: true },
        { sort: "-created_date", limit: 30 },
      ),
    ]);

    const signedFiles = await Promise.all(
      (files.items ?? []).map(async (file) => {
        let url = "";
        try {
          const signed = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: file.file_uri, expires_in: 900 });
          url = signed?.signed_url ?? "";
        } catch {
          url = "";
        }
        return { id: file.id, file_name: file.file_name, kind: file.kind, url };
      }),
    );

    return {
      project: projectSummary(project),
      client_name: project.client_name,
      brief: project.client_summary || "",
      items: (items.items ?? []).map((item) => ({
        id: item.id,
        garment_category: item.garment_category,
        quantity: item.quantity,
      })),
      files: signedFiles,
      updates: (updates.items ?? []).map((update) => ({
        id: update.id,
        type: update.type,
        title: update.title,
        body: update.body,
        actor_name: update.actor_name,
        created_date: update.created_date,
      })),
    };
  });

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

    const patch = {};
    for (const key of [
      "status",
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

    if (data.status && data.status !== project.status) {
      await sr.entities.ProjectActivity.create({
        project_id: project.id,
        project_code: project.project_code,
        type: "status_change",
        title: `Status updated to ${data.status.replace(/_/g, " ")}`,
        body: "",
        actor_name: data.actor_name || context.user.full_name || "ORA studio",
        visible_to_client: true,
      });
    }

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
        first_name: (project.client_name || "").split(" ")[0] || project.client_name,
        project_code: project.project_code,
        project_title: project.title,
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

/* ------------------------------------------------------------------ */
/* One-page order flow                                                 */
/* ------------------------------------------------------------------ */

const MIN_ORDER_UNITS = 20;

const sizeTotal = (run) => (run ?? []).reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);

function orderSummary({ garments, quantity_range, size_run, needed_by, notes, files }) {
  const parts = [`Items — ${garments.join(", ")}`, `Quantity — ${quantity_range}`];
  const sizes = (size_run ?? []).filter((row) => Number(row.quantity) > 0);
  if (sizes.length) {
    parts.push(`Sizes — ${sizes.map((row) => `${row.size} ${row.quantity}`).join(", ")} (${sizeTotal(sizes)} pieces)`);
  }
  if (needed_by) parts.push(`Needed by — ${needed_by}`);
  if (notes) parts.push(`Notes — ${notes}`);
  if (files?.length) parts.push(`Files — ${files.map((file) => file.file_name).join(", ")}`);
  return parts.join("\n");
}

async function findOrCreateOrganization(sr, { name, contactName, email, phone }) {
  if (!name) return "";
  const matches = await sr.entities.Organization.filter({ name });
  if (matches.length) return matches[0].id;
  const org = await sr.entities.Organization.create({
    name,
    primary_contact_name: contactName,
    primary_contact_email: email,
    primary_contact_phone: phone || "",
    status: "prospect",
  });
  await sr.entities.OrganizationMember.create({
    organization_id: org.id,
    organization_name: name,
    full_name: contactName,
    email,
    role: "organization_owner",
    status: "active",
  });
  return org.id;
}

async function notifyOrder(sr, { project, settings, origin }) {
  const to = (project.client_email || "").toLowerCase();
  if (!to) {
    await sr.entities.Project.update(project.id, { email_status: "pending" });
    return "no_email";
  }
  const result = await sendAndLog(sr, {
    to,
    template_name: "InquiryConfirmation",
    variables: {
      first_name: (project.client_name || "").split(" ")[0] || project.client_name,
      project_code: project.project_code,
      project_title: project.title,
      purpose: PURPOSE_LABEL[project.purpose] ?? project.purpose,
      garments: (project.garment_categories ?? []).join(", ") || "To be confirmed with the studio",
      quantity: project.quantity_range || "To be confirmed",
      timeline: project.target_date || "Flexible",
      response_window: `within ${settings.response_hours} business hours`,
      business_hours: settings.business_hours,
      portal_url: origin ? `${origin}/projects` : "",
      app_name: "ORA Collective Studios",
    },
    event: "order_confirmation_email",
    project,
  });
  const status = result.status === "sent" ? "sent" : "failed";
  await sr.entities.Project.update(project.id, { email_status: status });
  return status;
}

async function notifyStudio(sr, { project, settings, origin }) {
  if (!settings.studio_email) return "no_studio_email";
  const result = await sendAndLog(sr, {
    to: settings.studio_email,
    template_name: "StudioInquiryAlert",
    variables: {
      project_code: project.project_code,
      project_title: project.title,
      client_name: project.client_name,
      organization: project.organization_name || "Individual client",
      email: project.client_email || "Not provided",
      phone: project.client_phone || "Not provided",
      purpose: PURPOSE_LABEL[project.purpose] ?? project.purpose,
      garments: (project.garment_categories ?? []).join(", ") || "Not specified",
      quantity: project.quantity_range || "Not specified",
      timeline: project.target_date || "Flexible",
      budget: project.budget_range || "Not provided",
      summary: project.client_summary || "",
      studio_url: origin ? `${origin}/studio/projects/${project.project_code}` : "",
    },
    event: "studio_order_alert_email",
    project,
  });
  return result.status;
}

async function saveClientProfile(sr, project) {
  const email = (project.client_email || "").toLowerCase();
  const phone = (project.client_phone || "").trim();
  if (!email && !phone) return;
  const payload = {
    email,
    full_name: project.client_name || "",
    organization_name: project.organization_name || "",
    phone: project.client_phone || "",
    purpose: project.purpose,
    garments: project.garment_categories ?? [],
    quantity_range: project.quantity_range || "",
    size_run: project.size_run ?? [],
    last_project_code: project.project_code,
    last_project_id: project.id,
    last_order_at: new Date().toISOString(),
  };
  const existing = email
    ? await sr.entities.ClientProfile.filter({ email })
    : await sr.entities.ClientProfile.filter({ phone });
  if (existing.length) {
    await sr.entities.ClientProfile.update(existing[0].id, {
      ...payload,
      order_count: (existing[0].order_count || 0) + 1,
    });
  } else {
    await sr.entities.ClientProfile.create({ ...payload, order_count: 1 });
  }
}

export const submitOrder = createServerFn({ method: "POST" })
  .validator(
    z.object({
      idempotency_key: z.string().min(8).max(64),
      purpose: z.enum(["uniforms", "merchandise", "brand_development", "creative_design", "reorder", "guidance", "other"]),
      garments: z.array(z.string().max(60)).min(1).max(12),
      quantity_range: z.string().min(1).max(60),
      size_run: z
        .array(z.object({ size: z.string().min(1).max(12), quantity: z.number().int().min(0).max(100000) }))
        .max(20)
        .optional(),
      needed_by: optionalText(20),
      notes: optionalText(2000),
      files: z
        .array(
          z.object({
            file_uri: z.string().min(3).max(500),
            file_name: z.string().min(1).max(200),
            file_type: z.string().max(120),
            kind: z.enum(["logo", "inspiration", "document"]).optional(),
          }),
        )
        .max(6)
        .optional(),
      client_name: z.string().min(2).max(120),
      client_email: z.union([emailField, z.literal("")]).optional(),
      client_phone: optionalText(40),
      organization_name: optionalText(160),
      save_profile: z.boolean().optional(),
      origin: optionalText(200),
    })
      .refine((value) => Boolean((value.client_email || "").trim() || (value.client_phone || "").trim()), {
        message: "Add an email or a phone number so the studio can reach you",
        path: ["client_email"],
      })
      .refine((value) => sizeTotal(value.size_run) === 0 || sizeTotal(value.size_run) >= MIN_ORDER_UNITS, {
        message: `The minimum order is ${MIN_ORDER_UNITS} units`,
        path: ["size_run"],
      }),
  )

  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const settings = await loadSettings(sr);

    if (settings.intake_open === false) {
      setResponseStatus(423);
      throw Object.assign(new Error(settings.intake_closed_message || "Orders are paused right now"), { status: 423 });
    }

    const existing = await sr.entities.Project.filter({ idempotency_key: data.idempotency_key });
    if (existing.length) {
      return {
        project_code: existing[0].project_code,
        email_status: existing[0].email_status,
        response_hours: settings.response_hours,
        business_hours: settings.business_hours,
        duplicate: true,
      };
    }

    const email = (data.client_email || "").trim().toLowerCase();
    const phone = (data.client_phone || "").trim();
    const orgName = (data.organization_name || "").trim();
    const organizationId = await findOrCreateOrganization(sr, {
      name: orgName,
      contactName: data.client_name,
      email,
      phone,
    });

    const projectCode = await nextProjectCode(sr);
    const title = `${orgName || data.client_name} — ${PURPOSE_LABEL[data.purpose] ?? "Order"}`;
    const owner = settings.default_owner_email || settings.studio_email || "";

    const project = await sr.entities.Project.create({
      project_code: projectCode,
      title,
      purpose: data.purpose,
      status: "inquiry_received",
      priority: "normal",
      organization_id: organizationId,
      organization_name: orgName,
      client_name: data.client_name.trim(),
      client_email: email,
      client_phone: phone,
      garment_categories: data.garments,
      quantity_range: data.quantity_range,
      size_run: data.size_run ?? [],
      target_date: data.needed_by || null,
      description: data.notes || "",
      client_summary: orderSummary(data),
      owner_email: owner,
      next_action: "Review order and confirm scope",
      next_action_due: addBusinessHours(settings.response_hours),
      submitted_at: new Date().toISOString(),
      file_count: data.files?.length ?? 0,
      email_status: "pending",
      idempotency_key: data.idempotency_key,
    });

    if (data.files?.length) {
      await sr.entities.ProjectFile.bulkCreate(
        data.files.map((file) => ({
          project_id: project.id,
          project_code: projectCode,
          file_uri: file.file_uri,
          file_name: file.file_name,
          file_type: file.file_type,
          kind: file.kind || "logo",
          uploaded_by_name: data.client_name,
        })),
      );
    }

    await sr.entities.ProjectLineItem.bulkCreate(
      data.garments.map((garment, index) => ({
        project_id: project.id,
        project_code: projectCode,
        garment_category: garment,
        quantity: data.quantity_range,
        notes: "",
        sort_order: index,
      })),
    );

    await sr.entities.ProjectActivity.create({
      project_id: project.id,
      project_code: projectCode,
      type: "submission",
      title: "Order submitted",
      body: orderSummary(data),
      actor_name: data.client_name,
      visible_to_client: true,
    });

    await sr.entities.StudioTask.create({
      project_id: project.id,
      project_code: projectCode,
      title: `Review new order — ${title}`,
      notes: orderSummary(data),
      assignee_email: owner,
      due_date: addBusinessHours(settings.response_hours),
      priority: "high",
      status: "open",
    });

    const emailStatus = await notifyOrder(sr, {
      project,
      settings,
      origin: resolveOrigin(data.origin),
    });
    await notifyStudio(sr, { project, settings, origin: resolveOrigin(data.origin) });

    if (data.save_profile !== false) await saveClientProfile(sr, project);

    return {
      project_code: projectCode,
      email_status: emailStatus,
      has_email: Boolean(email),
      response_hours: settings.response_hours,
      business_hours: settings.business_hours,
      duplicate: false,
    };
  });

export const getOrderDefaults = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const sr = context.getBase44().asServiceRole;
    const email = (context.user.email || "").toLowerCase();
    const profiles = await sr.entities.ClientProfile.filter({ email });
    const profile = profiles[0] ?? null;

    let source = null;
    if (profile?.last_project_code) {
      const matches = await sr.entities.Project.filter({ project_code: profile.last_project_code });
      source = matches[0] ?? null;
    }
    if (!source) {
      const page = await sr.entities.Project.filter({ client_email: email }, { sort: "-created_date", limit: 1 });
      source = page.items?.[0] ?? null;
    }
    if (!source) return { lastOrder: null };

    return {
      lastOrder: {
        first_name: (context.user.full_name || source.client_name || "there").split(" ")[0],
        garments: source.garment_categories ?? [],
        quantity_range: source.quantity_range || "",
        size_run: source.size_run ?? [],
        project_code: source.project_code,
      },
    };
  });

export const reorderLastOrder = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ origin: optionalText(200) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const settings = await loadSettings(sr);
    const email = (context.user.email || "").toLowerCase();

    const profiles = await sr.entities.ClientProfile.filter({ email });
    const profile = profiles[0] ?? null;

    let source = null;
    if (profile?.last_project_code) {
      const matches = await sr.entities.Project.filter({ project_code: profile.last_project_code });
      source = matches[0] ?? null;
    }
    if (!source) {
      const page = await sr.entities.Project.filter({ client_email: email }, { sort: "-created_date", limit: 1 });
      source = page.items?.[0] ?? null;
    }
    if (!source) {
      setResponseStatus(404);
      throw Object.assign(new Error("No previous order found — start a new order below."), { status: 404 });
    }

    const projectCode = await nextProjectCode(sr);
    const project = await sr.entities.Project.create({
      project_code: projectCode,
      title: source.title,
      purpose: source.purpose,
      status: "inquiry_received",
      priority: "normal",
      organization_id: source.organization_id || "",
      organization_name: source.organization_name || "",
      client_name: source.client_name,
      client_email: email,
      client_phone: source.client_phone || "",
      garment_categories: source.garment_categories ?? [],
      quantity_range: source.quantity_range || "",
      size_run: source.size_run ?? [],
      description: source.description || "",
      client_summary: `Reorder of ${source.project_code}\n${source.client_summary || ""}`.trim(),
      reorder_reference: source.project_code,
      owner_email: source.owner_email || settings.default_owner_email || "",
      next_action: "Confirm reorder and production slot",
      next_action_due: addBusinessHours(settings.response_hours),
      submitted_at: new Date().toISOString(),
      file_count: 0,
      email_status: "pending",
      idempotency_key: `reorder-${projectCode}`,
    });

    await sr.entities.ProjectActivity.create({
      project_id: project.id,
      project_code: projectCode,
      type: "submission",
      title: `Reorder placed from ${source.project_code}`,
      body: source.client_summary || "",
      actor_name: source.client_name,
      visible_to_client: true,
    });

    await sr.entities.StudioTask.create({
      project_id: project.id,
      project_code: projectCode,
      title: `Confirm reorder — ${source.title}`,
      notes: `Repeat of ${source.project_code}.`,
      assignee_email: source.owner_email || "",
      due_date: addBusinessHours(settings.response_hours),
      priority: "high",
      status: "open",
    });

    const emailStatus = await notifyOrder(sr, { project, settings, origin: resolveOrigin(data.origin) });
    await notifyStudio(sr, { project, settings, origin: resolveOrigin(data.origin) });
    await saveClientProfile(sr, project);

    return {
      project_code: projectCode,
      email_status: emailStatus,
      has_email: Boolean(project.client_email),
      response_hours: settings.response_hours,
      business_hours: settings.business_hours,
      reordered: true,
    };
  });