// Logging a client's email reply by hand. Inbound mail is not connected to this app (the Gmail
// connector is not authorized), so the studio pastes the reply in and it joins the project history.
// A reply is evidence only: it never approves a quote, artwork or an action request.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { setResponseStatus } from "@tanstack/react-start/server";
import { requireUser } from "@/lib/auth-middleware";
import { plainReplyBody, replyKey, safeSourceLink, senderMatches } from "@/lib/email-reply";

const optionalText = (max) => z.string().max(max).optional().or(z.literal(""));
const deny = (message = "Studio access required") => {
  setResponseStatus(403);
  throw Object.assign(new Error(message), { status: 403 });
};

export const logEmailReply = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      project_id: z.string().min(3).max(60),
      from_email: z.string().min(3).max(160),
      from_name: optionalText(120),
      subject: optionalText(200),
      message_id: optionalText(200),
      thread_id: optionalText(200),
      received_at: optionalText(40),
      body: z.string().min(2).max(6000),
      source_link: optionalText(500),
    }),
  )
  .handler(async ({ data, context }) => {
    if (context.user?.role !== "admin") deny();
    const sr = context.getBase44().asServiceRole;
    const project = await sr.entities.Project.get(data.project_id);

    const body = plainReplyBody(data.body);
    if (body.length < 2) {
      setResponseStatus(400);
      throw Object.assign(new Error("The reply text is too short to log."), { status: 400 });
    }
    const key = replyKey({ message_id: data.message_id, from_email: data.from_email, received_at: data.received_at, subject: data.subject });
    const existing = await sr.entities.EmailReply.filter({ project_id: project.id, reply_key: key }, { limit: 1 });
    const duplicate = (existing.items ?? [])[0];
    if (duplicate) {
      return {
        ok: false,
        code: "duplicate",
        message: "That reply is already on this project. Nothing was added.",
        reply: { id: duplicate.id, received_at: duplicate.received_at || duplicate.created_date },
      };
    }

    const matches = senderMatches(project, data.from_email);
    const receivedAt = data.received_at && !Number.isNaN(Date.parse(data.received_at)) ? new Date(data.received_at).toISOString() : new Date().toISOString();
    const reply = await sr.entities.EmailReply.create({
      project_id: project.id,
      project_code: project.project_code,
      from_email: String(data.from_email).trim().toLowerCase(),
      from_name: data.from_name || "",
      subject: data.subject || "",
      message_id: data.message_id || "",
      reply_key: key,
      thread_id: data.thread_id || "",
      received_at: receivedAt,
      body_text: body,
      source_link: safeSourceLink(data.source_link),
      sender_matches: matches,
      status: "new",
      logged_by_email: context.user.email || "",
      logged_by_name: context.user.full_name || "",
    });

    // The event records who typed it in, not just who it claims to be from: a pasted reply is
    // studio-entered evidence, never an authenticated message from the client's account.
    const logger = context.user.full_name || context.user.email || "the studio";
    const claimed = data.from_name ? `${data.from_name} <${data.from_email}>` : data.from_email;
    await sr.entities.ProjectEvent.create({
      project_id: project.id,
      project_code: project.project_code,
      type: "email_reply",
      summary: `Email reply logged by ${logger} — claimed sender ${claimed}${data.subject ? ` — ${data.subject}` : ""}${matches ? "" : " (unrecognised sender)"}`,
      visible_to_client: false,
      actor_role: "studio",
      actor_name: logger,
      subject_type: "EmailReply",
      subject_id: reply.id,
      occurred_at: receivedAt,
    });

    return {
      ok: true,
      reply: { id: reply.id, received_at: receivedAt },
      sender_matches: matches,
      warning: matches
        ? ""
        : "This address is not the client's recorded address. The reply is logged, but it is not treated as the client speaking for the project.",
    };
  });

export const listEmailReplies = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ project_id: z.string().min(3).max(60) }))
  .handler(async ({ data, context }) => {
    if (context.user?.role !== "admin") deny();
    const sr = context.getBase44().asServiceRole;
    const page = await sr.entities.EmailReply.filter({ project_id: data.project_id }, { sort: "-received_at", limit: 20 });
    return {
      replies: (page.items ?? []).map((reply) => ({
        id: reply.id,
        from_email: reply.from_email || "",
        from_name: reply.from_name || "",
        subject: reply.subject || "",
        received_at: reply.received_at || reply.created_date,
        body_text: reply.body_text || "",
        source_link: reply.source_link || "",
        sender_matches: reply.sender_matches === true,
        status: reply.status || "new",
      })),
    };
  });

export const markEmailReplyHandled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(3).max(60), handled: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    if (context.user?.role !== "admin") deny();
    const sr = context.getBase44().asServiceRole;
    const handled = data.handled !== false;
    const reply = await sr.entities.EmailReply.update(data.id, {
      status: handled ? "handled" : "new",
      handled_at: handled ? new Date().toISOString() : "",
      handled_by: handled ? context.user.email || "" : "",
    });
    return { reply: { id: reply.id, status: reply.status } };
  });