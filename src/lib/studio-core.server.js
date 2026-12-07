// Server-only helpers shared by the app's server functions (server-fns.js and
// intake-fns.js). A *.server.js module: the build refuses to ship it to the browser.
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";

export const STUDIO_EMAIL = "info@oracollectivestudios.com";

export const DEFAULT_SETTINGS = {
  studio_email: STUDIO_EMAIL,
  response_hours: 24,
  business_hours: "Monday to Friday, 9am – 5pm",
  intake_open: true,
  default_owner_email: STUDIO_EMAIL,
  delivery_buffer_days: 14,
  intake_closed_message: "",
};

export async function loadSettings(sr) {
  const rows = await sr.entities.StudioSetting.list();
  return { ...DEFAULT_SETTINGS, ...(rows[0] ?? {}) };
}

export function addBusinessHours(hours) {
  const date = new Date();
  date.setHours(date.getHours() + (Number(hours) || 24));
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

export function resolveOrigin(fallback) {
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

export function requireAdmin(user) {
  if (!user || user.role !== "admin") {
    setResponseStatus(403);
    throw Object.assign(new Error("Studio administrator access required"), { status: 403 });
  }
}

export async function logAutomation(sr, { event, status, message, project, recipient }) {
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

export async function sendAndLog(sr, { to, template_name, variables, event, project, subject, body }) {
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

export async function nextProjectCode(sr) {
  const year = new Date().getFullYear();
  const total = await sr.entities.Project.count({});
  for (let i = 1; i <= 25; i += 1) {
    const code = `ORA-${year}-${String(total + i).padStart(4, "0")}`;
    const clash = await sr.entities.Project.filter({ project_code: code });
    if (!clash.length) return code;
  }
  return `ORA-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
}
