// The creative board of one project: notes, images and comment threads. The studio decides
// which notes the client sees; the client's notes are always shared with the studio.
// Unsaved text stays on this device (useDraft) through refreshes and failed saves.
import { useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { addProjectNote, deleteProjectNote, updateProjectNote } from "@/lib/workflow-fns";
import { describeError } from "@/lib/useCommand";
import { useDraft } from "@/lib/useDraft";
import { formatDateTime } from "@/lib/format";
import { checkUploadCandidate } from "@/features/intake/schema";
import { TextArea, TextInput } from "@/components/intake/fields";
import { Button, Empty, ErrorNotice } from "@/components/workflow/ui";
import { ConfirmShare } from "@/components/workflow/ConfirmShare";

const KINDS = [
  { value: "idea", label: "Idea" },
  { value: "concept", label: "Concept" },
  { value: "sketch", label: "Sketch" },
  { value: "mockup", label: "Mockup" },
  { value: "note", label: "Note" },
];

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export function ProjectBoard({ projectId, notes, studio, draftPrefix, reload, closed }) {
  const top = notes.filter((n) => !n.parent_id);
  const replies = (id) => notes.filter((n) => n.parent_id === id).sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));
  return (
    <div className="space-y-5">
      {closed ? null : <Composer projectId={projectId} studio={studio} draftKey={`${draftPrefix}:board:new`} reload={reload} />}
      {top.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {top.map((note) => (
            <NoteCard key={note.id} note={note} replies={replies(note.id)} projectId={projectId} studio={studio} draftPrefix={draftPrefix} reload={reload} closed={closed} />
          ))}
        </ul>
      ) : (
        <div className="border border-border bg-card">
          <Empty>{studio ? "Nothing on this project's board yet." : "Nothing on your board yet. Add ideas, references or comments for the studio."}</Empty>
        </div>
      )}
    </div>
  );
}

// Runs a board save. When the server asks for the recipient to be confirmed (the studio is about to
// show a note to a client), the save waits for the dialog and is repeated with the project code
// echoed back; nothing is shared before that. `fn(code)` receives the confirmed code on the repeat.
function useSaver() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const run = async (fn, onDone) => {
    if (busy) return null;
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result && result.ok === false) {
        if (result.code === "confirm_recipient" && result.recipient) setConfirm({ recipient: result.recipient, fn, onDone });
        else setError(result);
        return null;
      }
      if (onDone) await onDone(result);
      return result;
    } catch (err) {
      setError(describeError(err));
      return null;
    } finally {
      setBusy(false);
    }
  };
  const proceed = async () => {
    const pending = confirm;
    setConfirm(null);
    if (pending) await run(() => pending.fn(pending.recipient.project_code), pending.onDone);
  };
  return { busy, error, run, setError, confirm, setConfirm, proceed };
}

function ShareDialog({ saver, title }) {
  const r = saver.confirm?.recipient;
  return (
    <ConfirmShare
      open={!!saver.confirm}
      onOpenChange={(open) => (open ? null : saver.setConfirm(null))}
      title={title}
      recipient={r ? `${r.name || "The client"}, on project ${r.project_code}` : ""}
      detail={r?.sent_to ? `Their portal account: ${r.sent_to}.` : "Only this project's confirmed client sees it, on their project page."}
      confirmLabel="Show to this client"
      onConfirm={saver.proceed}
    />
  );
}

function Composer({ projectId, studio, draftKey, reload }) {
  const initial = { kind: "idea", title: "", body: "", visibility: "internal", image_uri: "", image_name: "", command_id: "" };
  const [form, setForm, clear, restored] = useDraft(draftKey, initial);
  const [uploading, setUploading] = useState(false);
  const saver = useSaver();
  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = checkUploadCandidate({ name: file.name, type: file.type, size: file.size });
    if (problem || !file.type.startsWith("image/")) {
      saver.setError({ message: problem || "Add an image (PNG, JPG or WebP)." });
      return;
    }
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setForm((p) => ({ ...p, image_uri: file_uri, image_name: file.name }));
    } catch (err) {
      saver.setError(describeError(err));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) return saver.setError({ message: "Give the note a title." });
    // The id is kept with the draft, so a retry after a lost response cannot post twice.
    const command_id = form.command_id || newId();
    if (!form.command_id) setForm((p) => ({ ...p, command_id }));
    const visibility = form.visibility;
    await saver.run(
      (confirm_project_code) =>
        addProjectNote({
          data: {
            project_id: projectId,
            command_id,
            kind: form.kind,
            title: form.title.trim(),
            body: form.body.trim(),
            image_uri: form.image_uri,
            ...(studio ? { visibility } : {}),
            ...(confirm_project_code ? { confirm_project_code } : {}),
          },
        }),
      async () => {
        clear(initial);
        toast.success(studio && visibility === "internal" ? "Added to the board (studio only)." : "Added to the board.");
        await reload();
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-3 border border-border bg-card p-4" aria-label="Add to the board" noValidate>
      <p className="text-[11px] uppercase tracking-[0.18em]">Add to the board</p>
      {restored && (form.title || form.body) ? <p className="text-[11px] text-muted-foreground">Restored your unsaved note.</p> : null}
      <div className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
        <label className="text-[12.5px]">
          Type
          <select value={form.kind} onChange={set("kind")} className="mt-1 min-h-[48px] w-full border border-border bg-card px-3">
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12.5px]">
          Title
          <TextInput value={form.title} onChange={set("title")} maxLength={120} className="mt-1" />
        </label>
      </div>
      <label className="block text-[12.5px]">
        Details <span className="text-muted-foreground">(optional)</span>
        <TextArea value={form.body} onChange={set("body")} maxLength={2000} className="mt-1 min-h-[88px]" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <label className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-border px-3 text-[12.5px] hover:border-foreground ${uploading ? "opacity-60" : ""}`}>
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
          {form.image_name ? `Image: ${form.image_name}` : "Add an image"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={upload} disabled={uploading} />
        </label>
        {form.image_uri ? (
          <Button variant="quiet" onClick={() => setForm((p) => ({ ...p, image_uri: "", image_name: "" }))}>
            Remove image
          </Button>
        ) : null}
        {studio ? (
          <label className="flex min-h-[44px] items-center gap-2 text-[12.5px]">
            <input type="checkbox" className="h-4 w-4 accent-foreground" checked={form.visibility === "client"} onChange={(e) => setForm((p) => ({ ...p, visibility: e.target.checked ? "client" : "internal" }))} />
            Show to the client
          </label>
        ) : null}
      </div>
      <ErrorNotice error={saver.error} onRetry={() => submit({ preventDefault() {} })} />
      <ShareDialog saver={saver} title={form.title.trim()} />
      <Button type="submit" pending={saver.busy} disabled={uploading}>
        Add to board
      </Button>
    </form>
  );
}

function NoteCard({ note, replies, projectId, studio, draftPrefix, reload, closed }) {
  const [editing, setEditing] = useState(false);
  const saver = useSaver();
  const mine = studio || note.author === "you";
  const [edit, setEdit, clearEdit] = useDraft(`${draftPrefix}:board:edit:${note.id}`, { title: note.title, body: note.body });
  const [reply, setReply, clearReply] = useDraft(`${draftPrefix}:board:reply:${note.id}`, { body: "", command_id: "" });

  const save = async () => {
    const result = await saver.run(() => updateProjectNote({ data: { id: note.id, title: edit.title.trim(), body: edit.body, updated_date: note.updated_date || "" } }));
    if (result) {
      clearEdit({ title: edit.title, body: edit.body });
      setEditing(false);
      toast.success("Note saved.");
      await reload();
    }
  };
  const toggleVisibility = async () => {
    const next = note.visibility === "client" ? "internal" : "client";
    await saver.run(
      (confirm_project_code) => updateProjectNote({ data: { id: note.id, visibility: next, ...(confirm_project_code ? { confirm_project_code } : {}) } }),
      async () => {
        toast.success(next === "client" ? "Now visible to the client." : "Now studio only.");
        await reload();
      },
    );
  };
  const remove = async () => {
    if (!window.confirm(`Delete “${note.title}” and its comments?`)) return;
    const result = await saver.run(() => deleteProjectNote({ data: { id: note.id } }));
    if (result) {
      toast.success("Deleted.");
      await reload();
    }
  };
  const sendReply = async (event) => {
    event.preventDefault();
    if (!reply.body.trim()) return;
    const command_id = reply.command_id || newId();
    if (!reply.command_id) setReply((p) => ({ ...p, command_id }));
    const result = await saver.run(() => addProjectNote({ data: { project_id: projectId, command_id, kind: "note", title: "Comment", body: reply.body.trim(), parent_id: note.id } }));
    if (result) {
      clearReply({ body: "", command_id: "" });
      await reload();
    }
  };

  return (
    <li className="flex flex-col border border-border bg-card">
      {note.imageUrl ? <img src={note.imageUrl} alt={note.title} className="max-h-[320px] w-full object-cover" loading="lazy" /> : null}
      <div className="flex-1 space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
          <span>
            {note.kind} · {studio ? (note.author_role === "client" ? "client" : note.author_name || "studio") : note.author === "you" ? "you" : "ORA studio"}
          </span>
          {studio ? <span className={note.visibility === "client" ? "text-foreground" : ""}>{note.visibility === "client" ? "Client can see" : "Studio only"}</span> : null}
        </div>
        {editing ? (
          <div className="space-y-2">
            <TextInput aria-label="Title" value={edit.title} onChange={(e) => setEdit((p) => ({ ...p, title: e.target.value }))} maxLength={120} />
            <TextArea aria-label="Details" value={edit.body} onChange={(e) => setEdit((p) => ({ ...p, body: e.target.value }))} maxLength={2000} />
            <div className="flex gap-2">
              <Button onClick={save} pending={saver.busy} disabled={!edit.title.trim()}>
                Save
              </Button>
              <Button variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <h3 className="font-display text-[19px] leading-snug">{note.title}</h3>
            {note.body ? <p className="whitespace-pre-line text-[12.5px] leading-relaxed">{note.body}</p> : null}
          </>
        )}
        <p className="text-[10.5px] text-muted-foreground">{formatDateTime(note.created_date)}</p>
        <ErrorNotice error={saver.error} onReload={reload} />
        <ShareDialog saver={saver} title={note.title} />
        {!closed && mine && !editing ? (
          <div className="flex flex-wrap gap-1">
            <Button variant="quiet" onClick={() => setEditing(true)}>
              Edit
            </Button>
            {studio ? (
              <Button variant="quiet" onClick={toggleVisibility}>
                {note.visibility === "client" ? "Make studio only" : "Show to client"}
              </Button>
            ) : null}
            <Button variant="quiet" onClick={remove} aria-label={`Delete ${note.title}`}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
            </Button>
          </div>
        ) : null}
      </div>
      <div className="border-t border-border p-4">
        {replies.length ? (
          <ul className="mb-3 space-y-2">
            {replies.map((r) => (
              <li key={r.id} className="text-[12px]">
                <span className="text-muted-foreground">{studio ? (r.author_role === "client" ? "Client" : r.author_name || "Studio") : r.author === "you" ? "You" : "ORA studio"}:</span> {r.body}
              </li>
            ))}
          </ul>
        ) : null}
        {closed ? null : (
          <form onSubmit={sendReply} className="flex gap-2">
            <label htmlFor={`reply-${note.id}`} className="sr-only">
              Comment on {note.title}
            </label>
            <TextInput id={`reply-${note.id}`} placeholder="Add a comment" value={reply.body} onChange={(e) => setReply((p) => ({ ...p, body: e.target.value }))} maxLength={2000} className="min-h-[44px] flex-1 text-[13px]" />
            <Button type="submit" variant="secondary" pending={saver.busy} disabled={!reply.body.trim()}>
              Post
            </Button>
          </form>
        )}
      </div>
    </li>
  );
}