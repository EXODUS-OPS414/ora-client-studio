// Helpers for logging a client's email reply by hand. A reply is evidence, never an approval: it
// cannot approve a quote, approve artwork or close an action request.
export function normalizeEmail(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function normalizeMessageId(value) {
  return String(value ?? "")
    .trim()
    .replace(/^<+|>+$/g, "")
    .toLowerCase()
    .slice(0, 200);
}

// The project's recorded client address is the only sender that counts as verified. A different
// address is logged and flagged, never treated as the client speaking for the project.
export function senderMatches(project, fromEmail) {
  const email = normalizeEmail(fromEmail);
  if (!email || !project) return false;
  return [project.client_email, project.reorder_prior_email].map(normalizeEmail).filter(Boolean).includes(email);
}

// Dedupe key: the message id when the studio has one, otherwise sender + received date + subject.
export function replyKey({ message_id, from_email, received_at, subject }) {
  const id = normalizeMessageId(message_id);
  if (id) return id;
  return [normalizeEmail(from_email), String(received_at ?? "").slice(0, 16), String(subject ?? "").trim().toLowerCase()]
    .join("|")
    .slice(0, 300);
}

// Replies are stored and shown as plain text, so no markup from a mailbox can run in the studio.
export function plainReplyBody(value, max = 4000) {
  return String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .slice(0, max)
    .trim();
}

// Only an https link on the studio's own mailbox provider is kept as the way back to the message.
export function safeSourceLink(value) {
  try {
    const url = new URL(String(value ?? "").trim());
    return url.protocol === "https:" ? url.toString().slice(0, 500) : "";
  } catch {
    return "";
  }
}