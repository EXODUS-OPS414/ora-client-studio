import { useRef, useState } from "react";
import { Images, Loader2, Paperclip, Plus, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { WHITEBOARD_KINDS } from "@/lib/productionStages";
import { ConfirmShare } from "@/components/workflow/ConfirmShare";
import { nextSpot } from "@/components/studio/whiteboard/board-layout";

const readAspect = (file) =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve(image.naturalWidth / image.naturalHeight || 4 / 3);
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve(4 / 3);
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });

const nameOf = (file) => file.name.replace(/\.[^.]+$/, "").slice(0, 110) || "Sketch";

export function BoardComposer({ onAdd, onAddPhotos, notes = [] }) {
  const inputRef = useRef(null);
  const [kind, setKind] = useState("concept");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  // Private by default. Notes for one project belong on that project's board, not here.
  const [shared, setShared] = useState(false);
  const [confirming, setConfirming] = useState("");
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const pickPhotos = async (files) => {
    const list = Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
    if (!list.length) return;
    setError("");
    setUploading(true);
    try {
      const added = [];
      for (const file of list) {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        added.push({ file_uri, name: nameOf(file), aspect: await readAspect(file) });
      }
      setPhotos((prev) => [...prev, ...added]);
    } catch (err) {
      setError(err?.message || "Those photos could not be uploaded.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const pinPhotos = async (share) => {
    setSaving(true);
    setError("");
    const spot = nextSpot(notes);
    const payload = photos.map((photo, index) => ({
      image_uri: photo.file_uri,
      title: photo.name,
      aspect: photo.aspect,
      width: 340,
      pos_x: spot.x + (index % 3) * 380,
      pos_y: spot.y + Math.floor(index / 3) * 400,
    }));
    const ok = await onAddPhotos({
      photos: payload,
      shared: share,
      ...(share ? { confirm_audience: "all_clients" } : {}),
    });
    setSaving(false);
    if (ok) {
      setPhotos([]);
      setShared(false);
    }
  };

  const saveNote = async (share) => {
    setSaving(true);
    setError("");
    const spot = nextSpot(notes);
    const ok = await onAdd({
      kind,
      title: title.trim(),
      body: body.trim(),
      shared: share,
      pos_x: spot.x,
      pos_y: spot.y,
      width: 300,
      ...(share ? { confirm_audience: "all_clients" } : {}),
    });
    setSaving(false);
    if (ok) {
      setTitle("");
      setBody("");
      setShared(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (title.trim().length < 2) {
      setError("Give the note a short title.");
      return;
    }
    if (shared) {
      setConfirming("note");
      return;
    }
    await saveNote(false);
  };

  const confirm = async () => {
    const action = confirming;
    setConfirming("");
    if (action === "photos") await pinPhotos(true);
    else await saveNote(true);
  };

  return (
    <form onSubmit={submit} className="border border-border bg-card p-4">
      <h2 className="text-[11px] uppercase tracking-[0.18em]">Add to the board</h2>

      <div className="mt-3">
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
          Notes <span className="normal-case tracking-normal">(optional)</span>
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

      <div className="mt-4 border-t border-border pt-3">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Photos</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="mt-2 inline-flex min-h-[36px] items-center gap-2 border border-border px-3 text-[11.5px] transition-colors hover:border-foreground disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Images className="h-3.5 w-3.5" aria-hidden="true" />}
          {uploading ? "Uploading…" : "Choose photos"}
        </button>
        <input ref={inputRef} type="file" accept="image/*" multiple className="sr-only" onChange={(event) => pickPhotos(event.target.files)} />
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">Pick as many as you like — each lands on the wall on its own.</p>

        {photos.length ? (
          <ul className="mt-2 space-y-1">
            {photos.map((photo, index) => (
              <li key={`${photo.file_uri}-${index}`} className="flex items-center justify-between gap-2 border border-border px-2 py-1 text-[11.5px]">
                <span className="truncate">{photo.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${photo.name}`}
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {photos.length ? (
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => (shared ? setConfirming("photos") : pinPhotos(false))}
            className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center gap-2 bg-foreground px-3 text-[11.5px] uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />}
            Pin {photos.length === 1 ? "the photo" : `${photos.length} photos`}
          </button>
        ) : null}
      </div>

      <label className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-[12px] leading-relaxed text-muted-foreground">
        <input
          type="checkbox"
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
        />
        Also show on the client studio board (every signed-in client will see it). For one client's project, use the
        board on that project instead.
      </label>

      {error ? <p className="mt-2 text-[11.5px] text-destructive">{error}</p> : null}

      <button
        type="submit"
        disabled={saving || uploading}
        className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 bg-foreground px-4 text-[11.5px] uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {saving ? "Saving…" : shared ? "Pin and share…" : "Pin the note"}
      </button>

      <ConfirmShare
        open={!!confirming}
        onOpenChange={(open) => (open ? null : setConfirming(""))}
        title={confirming === "photos" ? `${photos.length} photo${photos.length === 1 ? "" : "s"}` : title.trim()}
        recipient="Every signed-in client account on the ORA portal"
        detail="It is not tied to any project. You can make it internal again at any time."
        confirmLabel="Share with every client"
        onConfirm={confirm}
      />
    </form>
  );
}