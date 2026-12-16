// The one place a client-facing message is written. Both the preview the studio sees before
// sending and the notification that is actually delivered come from these functions, so the two
// can never drift apart. A *.server.js module: never shipped to the browser.
//
// A note here is the data the email is rendered from:
//   { audience, kind, subject, heading, intro, rows, body, cta }
// renderEmail (workflow.server.js) turns it into HTML and escapes every value.
import { emailProjectTitle } from "@/lib/studio-core.server";

const clip = (value, max) => String(value ?? "").trim().slice(0, max);

// The studio inbox is named in the message itself, so the reply address the preview shows is the
// address the client is actually told to use.
const replyLine = (studioEmail) => {
  const reply = String(studioEmail ?? "").trim();
  return reply ? `Reply to this email or write to ${reply}.` : "";
};

const withReply = (parts, studioEmail) => parts.map((part) => clip(part, 2000)).filter(Boolean).join("\n\n");

export function composeClientUpdate(project, input, { studioEmail } = {}) {
  const code = project.project_code;
  return {
    audience: "client",
    kind: "studio_update",
    subject: `An update on your project — ${code}`,
    heading: "An update from the studio.",
    intro: `About ${emailProjectTitle(project.title)}:`,
    rows: [["Project reference", code]],
    body: withReply([input.message, replyLine(studioEmail)], studioEmail),
    cta: { label: "Open your project", path: `/projects/${code}?tab=messages` },
  };
}

export function composeActionRequest(project, input, { studioEmail } = {}) {
  const code = project.project_code;
  const due = String(input.due_date ?? "").trim();
  return {
    audience: "client",
    kind: "client_action_request",
    subject: `Action needed on your project — ${code}`,
    heading: "The studio needs something from you.",
    intro: `About ${emailProjectTitle(project.title)}:`,
    rows: [["Project reference", code], ...(due ? [["Please respond by", due]] : [])],
    body: withReply([input.request, replyLine(studioEmail)], studioEmail),
    cta: { label: "Open your project", path: `/projects/${code}` },
  };
}

export const CLIENT_MESSAGE_COMMANDS = { post_update: composeClientUpdate, request_client_action: composeActionRequest };