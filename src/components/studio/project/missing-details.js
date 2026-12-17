// The message the studio starts from when asking a client for what is still missing.
//
// It is built from the qualification result, which already lists only the answers that block
// pricing — never a question the client has answered. It is a draft: the studio edits it in the
// client action composer, reads the email preview, and nothing is sent until they submit.
export function missingDetailsRequest(project = {}) {
  const missing = (project.qualification_missing ?? []).map((item) => String(item ?? "").trim()).filter(Boolean);
  if (!missing.length) return "";
  return [
    "To put your quote together, we still need:",
    "",
    ...missing.map((item) => `• ${item}`),
    "",
    "You can reply to this email, or add the details on your project page.",
  ].join("\n");
}