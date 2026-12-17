import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { listEmailReplies, logEmailReply, markEmailReplyHandled } from "@/lib/email-reply-fns";
import { describeError } from "@/lib/useCommand";
import { Field, TextArea, TextInput } from "@/components/intake/fields";
import { Button, Panel } from "@/components/workflow/ui";
import { useProject } from "@/components/studio/project/context";

const EMPTY = { from_email: "", subject: "", message_id: "", body: "", source_link: "" };

// Inbound email is not connected to this app, so a client's reply is logged here. It joins the
// project's timeline as the client's own message; nothing is approved by it.
export function EmailReplies() {
  const { view } = useProject();
  const project = view.project;
  const [form, setForm] = useState({ ...EMPTY, from_email: project.client_email || "" });
  const [replies, setReplies] = useState([]);
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await listEmailReplies({ data: { project_id: project.id } });
      setReplies(data.replies ?? []);
    } catch (error) {
      toast.error(describeError(error).message);
    }
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setBusy("log");
    try {
      const result = await logEmailReply({ data: { project_id: project.id, ...form } });
      if (!result.ok) {
        toast.error(result.message || "That reply could not be logged.");
        return;
      }
      toast.success(result.warning || "Reply logged on the project.");
      setForm({ ...EMPTY, from_email: form.from_email });
      await load();
    } catch (error) {
      toast.error(describeError(error).message);
    } finally {
      setBusy("");
    }
  };

  const handle = async (reply, handled) => {
    setBusy(reply.id);
    try {
      await markEmailReplyHandled({ data: { id: reply.id, handled } });
      await load();
    } catch (error) {
      toast.error(describeError(error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <Panel title="Client email replies">
      <div className="space-y-4 px-4 py-4">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          Automatic reply sync is not connected yet. Paste a client's reply and it joins the project history. Attachments are never
          copied — use the link back to the original message.
        </p>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="reply-from" label="From">
              <TextInput id="reply-from" type="email" value={form.from_email} onChange={set("from_email")} />
            </Field>
            <Field id="reply-subject" label="Subject">
              <TextInput id="reply-subject" value={form.subject} onChange={set("subject")} maxLength={200} />
            </Field>
          </div>
          <Field id="reply-body" label="Reply text" hint="Plain text; any markup is removed.">
            <TextArea id="reply-body" value={form.body} onChange={set("body")} maxLength={6000} className="min-h-[96px]" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="reply-message-id" label="Message id" hint="Stops the same reply being logged twice.">
              <TextInput id="reply-message-id" value={form.message_id} onChange={set("message_id")} maxLength={200} />
            </Field>
            <Field id="reply-link" label="Link to the original message" hint="https only. Nothing is imported.">
              <TextInput id="reply-link" value={form.source_link} onChange={set("source_link")} maxLength={500} />
            </Field>
          </div>
          <Button type="submit" pending={busy === "log"} disabled={!form.from_email.trim() || form.body.trim().length < 2}>
            Log reply
          </Button>
        </form>

        {replies.length ? (
          <ul className="space-y-2 border-t border-border pt-3">
            {replies.map((reply) => (
              <li key={reply.id} id={`reply-${reply.id}`} className="space-y-1 border border-border p-2.5">
                <p className="text-[12px]">
                  {reply.from_name ? `${reply.from_name} · ` : ""}
                  {reply.from_email}
                  {reply.sender_matches ? null : <span className="ml-2 text-destructive">unrecognised sender</span>}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(reply.received_at).toLocaleString("en-US")}
                  {reply.subject ? ` · ${reply.subject}` : ""}
                  {reply.status === "new" ? "" : " · handled"}
                </p>
                <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{reply.body_text}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {reply.source_link ? (
                    <a href={reply.source_link} target="_blank" rel="noreferrer" className="text-[11.5px] underline underline-offset-4">
                      Open the original message
                    </a>
                  ) : null}
                  <Button variant="quiet" pending={busy === reply.id} onClick={() => handle(reply, reply.status !== "handled")}>
                    {reply.status === "handled" ? "Mark unhandled" : "Mark handled"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[12px] text-muted-foreground">No replies logged on this project yet.</p>
        )}
      </div>
    </Panel>
  );
}