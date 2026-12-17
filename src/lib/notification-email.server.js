// Rendering and delivery of one notification email. Split out of workflow.server.js so the
// preview the studio sees and the delivery it records share one renderer.
// A *.server.js module: never shipped to the browser.
import { logAutomation } from "@/lib/studio-core.server";

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// The layout of the studio's MJML templates (base44/emails), rendered as plain table HTML so
// workflow emails need no new template files. Every dynamic value is escaped.
export function renderEmail({ eyebrow, heading, intro, rows: lines = [], body, href, cta }) {
  const paragraphs = String(body ?? "")
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#252525">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const table = lines
    .map(([label, value]) => `<tr><td style="padding:6px 0;font-size:13px;color:#666055;width:150px;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 0;font-size:13px;color:#252525">${escapeHtml(value)}</td></tr>`)
    .join("");
  const button = href && cta
    ? `<tr><td style="padding:26px 36px 34px;background:#ffffff"><a href="${escapeHtml(href)}" style="display:inline-block;background:#252525;color:#F2EBDD;text-decoration:none;font-weight:600;font-size:14px;padding:14px 26px">${escapeHtml(cta.label)}</a></td></tr>`
    : "";
  const top = eyebrow
    ? `<td style="background:#252525;padding:24px 36px;color:#F2EBDD;font-size:9px;letter-spacing:3px">${escapeHtml(eyebrow)}</td>`
    : `<td style="background:#252525;padding:28px 36px"><div style="color:#F2EBDD;font-family:Georgia,'Times New Roman',serif;font-size:24px;letter-spacing:3px">ORA</div><div style="color:#F2EBDD;font-size:9px;letter-spacing:3px;padding-top:6px">COLLECTIVE STUDIOS</div></td>`;
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F2EBDD;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2EBDD"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
<tr>${top}</tr>
<tr><td style="background:#ffffff;padding:36px 36px 8px"><div style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#252525">${escapeHtml(heading)}</div>${intro ? `<p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:#666055">${escapeHtml(intro)}</p>` : ""}</td></tr>
${table ? `<tr><td style="background:#ffffff;padding:18px 36px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #E2D9C8;padding-top:8px">${table}</table></td></tr>` : ""}
${paragraphs ? `<tr><td style="background:#ffffff;padding:18px 36px 0">${paragraphs}</td></tr>` : ""}
${button || `<tr><td style="background:#ffffff;padding:0 36px 30px"></td></tr>`}
<tr><td style="padding:18px 36px 24px;font-size:11px;color:#666055">ORA Collective Studios · Reply to this email or use your project page to reach the studio.</td></tr>
</table></td></tr></table></body></html>`;
}

export const deliveryView = (d) => ({
  id: d.id,
  project_id: d.project_id,
  project_code: d.project_code,
  event_id: d.event_id ?? "",
  command_id: d.command_id ?? "",
  kind: d.kind,
  audience: d.audience,
  recipient: d.recipient,
  subject: d.subject,
  status: d.status,
  attempts: d.attempts ?? 0,
  last_error: d.last_error ?? "",
  last_attempt_at: d.last_attempt_at ?? "",
  sent_at: d.sent_at ?? "",
  created_date: d.created_date,
  retryable: d.status !== "sent" && !!d.payload,
});

// One send attempt for a stored delivery. Never touches the business action that produced it.
export async function attemptDelivery(sr, delivery, project) {
  const at = new Date().toISOString();
  let status = "sent";
  let error = "";
  try {
    // A stored payload from before the category was set still goes out as transactional.
    const result = await sr.integrations.Core.SendEmail({ category: "transactional", ...delivery.payload });
    if (result && result.success === false) {
      status = "failed";
      error = result.message || result.reason || "Email refused by provider";
    }
  } catch (err) {
    status = "failed";
    error = String(err?.message ?? err).slice(0, 300);
  }
  const updated = await sr.entities.NotificationDelivery.update(delivery.id, {
    status,
    attempts: Number(delivery.attempts ?? 0) + 1,
    last_attempt_at: at,
    last_error: error,
    ...(status === "sent" ? { sent_at: at } : {}),
  });
  try {
    await logAutomation(sr, {
      event: `${delivery.kind}_email`,
      status: status === "sent" ? "success" : "failed",
      message: status === "sent" ? "Handed to email provider" : error,
      project: project ?? { id: delivery.project_id, project_code: delivery.project_code },
      recipient: delivery.recipient,
    });
  } catch {
    // The delivery record is the source of truth; the log is a convenience.
  }
  return { ...delivery, ...updated };
}