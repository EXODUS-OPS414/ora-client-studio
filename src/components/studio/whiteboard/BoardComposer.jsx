import { useRef, useState } from "react";
import { Images, Loader2, Paperclip, Plus, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { WHITEBOARD_KINDS } from "@/lib/productionStages";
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

// Adds to one client's board. Everything starts studio-only: showing it to the client is a separate,
// deliberate tick, so nothing reaches them by accident.
export function BoardComposer({ onAdd, onAddPhotos, notes = [], clientName, scoped = true }) {
  const inputRef = useRef(null);
  const [kind, setKind] = useState("concept");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [showToClient, setShowToClient] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const visibility = scoped && showToClient ? "client" : "internal";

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

  const pinPhotos = async () => {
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
    const ok = await onAddPhotos({ photos: payload, visibility });
    setSaving(false);
    if (ok) setPhotos([]);
  };

  const saveNote = async (event) => {
    event.preventDefault();
    if (title.trim().length < 2) {
      setError("Give the note a short title.");
      return;
    }
    setSaving(true);
    setError("");
    const spot = nextSpot(notes);
    const ok = await onAdd({
      kind,
      title: title.trim(),
      body: body.trim(),
      visibility,
      pos_x: spot.x,
      pos_y: spot.y,
      width: 300,
    });
    setSaving(false);
    if (ok) {
      setTitle("");
      setBody("");
    }
  };

  return (
    <form onSubmit={saveNote} className="border border-border bg-card p-4">
      <h2 className="text-[11px] uppercase tracking-[0.18em]">Add to this board</h2>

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

      {scoped ? (
        <label className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-[12px] leading-relaxed text-muted-foreground">
          <input
            type="checkbox"
            checked={showToClient}
            onChange={(event) => setShowToClient(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
          />
          <span>
            Show {clientName ? clientName.split(" ")[0] : "this client"} this
            <span className="block text-[11px]">Off means it stays on your side of the board only.</span>
          </span>
        </label>
      ) : null}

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
            onClick={pinPhotos}
            className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center gap-2 bg-foreground px-3 text-[11.5px] uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />}
            Pin {photos.length === 1 ? "the photo" : `${photos.length} photos`}
          </button>
        ) : null}
      </div>

      {error ? <p className="mt-2 text-[11.5px] text-destructive">{error}</p> : null}

      <button
        type="submit"
        disabled={saving || uploading}
        className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 bg-foreground px-4 text-[11.5px] uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        {saving ? "Saving…" : "Pin the note"}
      </button>
    </form>
  );
}