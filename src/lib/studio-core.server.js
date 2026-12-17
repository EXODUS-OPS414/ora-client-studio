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

// Links in outgoing emails use only these hosts. A visitor controls X-Forwarded-Host and the
// origin a form sends, so any other host falls back to the published address; otherwise anyone
// could make the studio's confirmation emails link to a site of their choosing.
export const PUBLISHED_ORIGIN = "https://oracollectivestudios.com";
const TRUSTED_HOSTS = [
  /^uppish-ora-studio-flow\.base44\.app$/,
  /^(?:[a-z0-9-]+\.)?oracollectivestudios\.com$/, // the domain, www or a studio subdomain
  /^[a-z0-9-]+--6b10371899fcac0713172fd2--[a-z0-9-]+\.base44\.app$/, // this app's branch previews
];
const LOCAL_HOST = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

export function trustedOrigin(candidate) {
  try {
    const host = new URL(candidate).host.toLowerCase();
    // Local development only: a production build never puts a localhost link in an email.
    if (LOCAL_HOST.test(host)) return process.env.NODE_ENV === "production" ? null : `http://${host}`;
    return TRUSTED_HOSTS.some((pattern) => pattern.test(host)) ? `https://${host}` : null;
  } catch {
    return null;
  }
}

export function resolveOrigin(fallback) {
  const candidates = [];
  try {
    const request = getRequest();
    const url = new URL(request.url);
    for (const host of [request.headers.get("x-forwarded-host"), request.headers.get("host"), url.host]) {
      if (host) candidates.push(`https://${host}`);
    }
  } catch {
    // No request context: only the fallback is left to check.
  }
  if (fallback) candidates.push(fallback);
  for (const candidate of candidates) {
    const origin = trustedOrigin(candidate);
    if (origin) return origin;
  }
  return PUBLISHED_ORIGIN;
}

// Customer emails can go to any address a visitor types, so the visitor-written parts of them
// (a first name, a project title) carry no links or markup: the forms cannot be used to send
// someone a message with a link in the studio's name.
const LINK_LIKE = /\b(?:https?:\/\/|www\.)\S*|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b(?:\/\S*)?/gi;

export function emailSafeText(value, max, fallback) {
  const text = String(value ?? "")
    .replace(/<[^>]*>?/g, " ")
    .replace(LINK_LIKE, " ")
    .replace(/[<>{}[\]\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return text || fallback;
}

export const emailFirstName = (fullName) => emailSafeText(String(fullName ?? "").trim().split(/\s+/)[0], 40, "friend");
export const emailProjectTitle = (title) => emailSafeText(title, 120, "your project");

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

export const EMAILS_HELD_MESSAGE =
  "Not sent: unusually many submissions in the last hour, so automatic emails were held. Retry from the studio.";

// Every email is also recorded as a NotificationDelivery holding the exact message, so a failed
// or held email can be resent from the studio's Failed notifications queue without repeating
// the action that triggered it. Recording is best effort: it never blocks the email or the caller.
async function recordDelivery(sr, { to, payload, event, project, outcome, audience }) {
  try {
    const at = new Date().toISOString();
    await sr.entities.NotificationDelivery.create({
      project_id: project?.id ?? "",
      project_code: project?.project_code ?? "",
      kind: event,
      audience: audience ?? (String(event).startsWith("studio_") ? "studio" : "client"),
      recipient: to,
      subject: payload.subject || payload.template_name || event,
      status: outcome.held ? "held" : outcome.status === "sent" ? "sent" : "failed",
      attempts: outcome.held ? 0 : 1,
      last_error: outcome.status === "sent" ? "" : String(outcome.message ?? "").slice(0, 300),
      last_attempt_at: outcome.held ? "" : at,
      ...(outcome.status === "sent" ? { sent_at: at } : {}),
      payload,
    });
  } catch {
    // The AutomationLog row above still records the outcome.
  }
}

export async function sendAndLog(sr, { to, template_name, variables, event, project, subject, body, hold = false, audience }) {
  if (!to) return { status: "failed", message: "No recipient configured" };
  // Everything sent here answers something a person just did (an inquiry, a request, a
  // consultation), so it goes out as transactional. Uncategorised, the platform treats it as
  // marketing and screens it: a send to a client who is not an app user can be refused or paused,
  // which is how a confirmation silently failed to leave after a submission.
  const payload = template_name
    ? { to, template_name, variables, category: "transactional" }
    : { to, subject, body, category: "transactional" };
  if (hold) {
    await logAutomation(sr, { event, status: "failed", message: EMAILS_HELD_MESSAGE, project, recipient: to });
    await recordDelivery(sr, { to, payload, event, project, audience, outcome: { status: "failed", message: EMAILS_HELD_MESSAGE, held: true } });
    return { status: "failed", message: EMAILS_HELD_MESSAGE, held: true };
  }
  let outcome;
  try {
    const result = await sr.integrations.Core.SendEmail(payload);
    if (result && result.success === false) {
      outcome = { status: "failed", message: result.message || result.reason || "Email refused by provider" };
    } else {
      outcome = { status: "sent" };
    }
  } catch (error) {
    outcome = { status: "failed", message: String(error?.message ?? error).slice(0, 300) };
  }
  await logAutomation(sr, {
    event,
    status: outcome.status === "sent" ? "success" : "failed",
    message: outcome.status === "sent" ? "Handed to email provider" : outcome.message,
    project,
    recipient: to,
  });
  await recordDelivery(sr, { to, payload, event, project, audience, outcome });
  return outcome;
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