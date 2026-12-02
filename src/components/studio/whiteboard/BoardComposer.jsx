import { useRef, useState } from "react";
import { Loader2, Paperclip, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { WHITEBOARD_KINDS } from "@/lib/productionStages";

export function BoardComposer({ onAdd }) {
  const inputRef = useRef(null);
  const [kind, setKind] = useState("concept");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [shared, setShared] = useState(true);
  const [image, setImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pickImage = async (file) => {
    if (!file) return;
    setError("");
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setImage({ file_uri, file_name: file.name });
    } catch (err) {
      setError(err?.message || "That image could not be uploaded.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (title.trim().length < 2) {
      setError("Give the note a short title.");
      return;
    }
    setSaving(true);
    setError("");
    const ok = await onAdd({
      kind,
      title: title.trim(),
      body: body.trim(),
      project_code: projectCode.trim(),
      image_uri: image?.file_uri ?? "",
      shared,
    });
    setSaving(false);
    if (ok) {
      setTitle("");
      setBody("");
      setProjectCode("");
      setImage(null);
    }
  };

  return (
    <form onSubmit={submit} className="border border-border bg-card p-4">
      <h2 className="text-[11px] uppercase tracking-[0.18em]">Add to the board</h2>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="board-kind" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Type
          </label>
          <select
            id="board-kind"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
            className="mt-1 min-h-[38px] w-full border border-border bg-card px-2 text-[12.5px]"
          >
            {WHITEBOARD_KINDS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="board-project" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Project (optional)
          </label>
          <input
            id="board-project"
            value={projectCode}
            onChange={(event) => setProjectCode(event.target.value)}
            placeholder="ORA-2026-0142"
            className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground"
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="board-title" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Title
        </label>
        <input
          id="board-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Crest placement study"
          className="mt-1 min-h-[38px] w-full border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground"
        />
      </div>

      <div className="mt-3">
        <label htmlFor="board-body" className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          Notes
        </label>
        <textarea
          id="board-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          placeholder="What are you exploring here?"
          className="mt-1 w-full border border-border bg-card px-2.5 py-2 text-[12.5px] outline-none focus:border-foreground"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex min-h-[36px] items-center gap-2 border border-border px-3 text-[11.5px] transition-colors hover:border-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />}
          {image ? image.file_name : uploading ? "Uploading…" : "Attach sketch"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => pickImage(event.target.files?.[0])}
        />
        {image ? (
          <button
            type="button"
            onClick={() => setImage(null)}
            className="text-[11.5px] text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
          >
            Remove
          </button>
        ) : null}
      </div>

      <label className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
        <input
          type="checkbox"
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
        />
        Share with clients on the live studio board
      </label>

      {error ? <p className="mt-2 text-[11.5px] text-destructive">{error}</p> : null}

      <button
        type="submit"
        disabled={saving || uploading}
        className="mt-3 inline-flex min-h-[40px] items-center gap-2 bg-foreground px-4 text-[11.5px] uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {saving ? "Saving…" : "Pin to board"}
      </button>
    </form>
  );
}