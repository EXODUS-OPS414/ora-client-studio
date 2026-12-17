import { useEffect, useState } from "react";
import { Check, Pencil, Eye, EyeOff, Trash2 } from "lucide-react";
import { Image } from "@/components/ui/image";
import { WHITEBOARD_KIND_LABEL } from "@/lib/productionStages";
import { cn } from "@/lib/utils";

// One thing pinned to the board: a print taped up, or a thought written on the surface. It is
// dragged and resized from here; where it lands is decided by the board.
export function CanvasNote({ item, editable, selected, onSelect, onDragStart, onDragMove, onDragEnd, onEdit, onDelete, onShare, onApprove }) {
  const { note, x, y, width, z } = item;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title ?? "");
  const [body, setBody] = useState(note.body ?? "");

  useEffect(() => {
    setTitle(note.title ?? "");
    setBody(note.body ?? "");
  }, [note.id, note.title, note.body]);

  const label = WHITEBOARD_KIND_LABEL[note.kind] ?? note.kind;
  const pinned = !!note.imageUrl;
  const fromClient = note.author_role === "client";
  const waiting = fromClient && note.review_status === "pending";
  const shared = note.visibility === "client";

  // Press, then move. The note follows the pointer until it is let go; capturing the pointer keeps
  // the moves coming even when it leaves the note, which is what makes the drop land.
  const begin = (mode) => (event) => {
    onSelect(note.id);
    if (!editable) return;
    if (mode === "move" && event.target.closest("[data-no-drag]")) return;
    event.preventDefault();
    const el = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // Without capture the moves still arrive while the pointer stays on the note.
    }
    const move = (e) => onDragMove(note.id, mode, e.clientX - startX, e.clientY - startY, e.clientX, e.clientY);
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      onDragEnd(note.id);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    onDragStart(note.id, mode);
  };

  const save = () => {
    setEditing(false);
    onEdit(note.id, { title: title.trim() || note.title || "New note", body: body.trim() });
  };

  return (
    <div className="absolute" style={{ left: x, top: y, width, zIndex: z }}>
      <article
        onPointerDown={begin("move")}
        // Without this the browser drags the picture itself and the note never moves.
        onDragStart={(event) => event.preventDefault()}
        className={cn(
          "group relative bg-card shadow-[0_8px_20px_rgba(0,0,0,0.14)]",
          selected && editable && "outline outline-1 outline-offset-2 outline-foreground",
          editable && "cursor-grab touch-none select-none",
        )}
      >
        {pinned ? (
          <div className="relative bg-card p-2 pb-8">
            <div className="w-full overflow-hidden bg-muted" style={{ aspectRatio: note.aspect || 4 / 3 }}>
              <Image src={note.imageUrl} alt={note.title || "Board photo"} fittingType="fill" className="h-full w-full" />
            </div>
            <p className="font-marker absolute inset-x-3 bottom-2 truncate text-[17px] leading-none text-foreground">{note.title}</p>
          </div>
        ) : (
          <div className="p-3">
            <p className="font-marker text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
            <h3 className="font-marker mt-0.5 whitespace-pre-line text-[25px] leading-[1.1] text-foreground">{note.title}</h3>
          </div>
        )}

        {note.body ? (
          <p className="font-marker whitespace-pre-line px-3 pb-2 text-[18px] leading-[1.25] text-foreground/85">{note.body}</p>
        ) : null}

        {editing ? (
          <div data-no-drag className="space-y-1 border-t border-border p-2">
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Title"
              aria-label="Note title"
              className="min-h-[34px] w-full border border-border bg-card px-2 text-[12.5px] outline-none focus:border-foreground"
            />
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={4}
              placeholder="Type here…"
              aria-label="Note text"
              className="w-full border border-border bg-card px-2 py-1.5 text-[12.5px] outline-none focus:border-foreground"
            />
            <div className="flex gap-1">
              <button type="button" onClick={save} className="min-h-[32px] bg-foreground px-2.5 text-[11px] text-primary-foreground">
                Save
              </button>
              <button type="button" onClick={() => setEditing(false)} className="min-h-[32px] border border-border px-2.5 text-[11px]">
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 px-3 pb-2">
          <span className="font-marker truncate text-[13px] text-muted-foreground">
            {fromClient ? `${note.author_name || "Client"} · client` : note.author_name || "Studio"}
          </span>
          {waiting ? (
            <span className="font-marker shrink-0 -rotate-2 border border-foreground/40 px-1 text-[12px] uppercase tracking-[0.1em] text-foreground/70">
              New
            </span>
          ) : shared ? (
            <span className="font-marker shrink-0 -rotate-2 border border-destructive/60 px-1 text-[12px] uppercase tracking-[0.1em] text-destructive">
              Client sees
            </span>
          ) : null}
        </div>

        {selected && editable && !editing ? (
          <div data-no-drag className="absolute -top-9 left-0 flex items-center gap-1 border border-border bg-card p-1 shadow-sm">
            <button type="button" onClick={() => setEditing(true)} aria-label="Edit this note" className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-foreground">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {onApprove && waiting ? (
              <button
                type="button"
                onClick={() => onApprove(note)}
                aria-label="Keep this on the board"
                title="Keep this on the board"
                className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
            {onShare ? (
              <button
                type="button"
                onClick={() => onShare(note)}
                aria-label={shared ? "Hide from this client" : "Show to this client"}
                title={shared ? "Hide from this client" : "Show to this client"}
                className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-foreground"
              >
                {shared ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            ) : null}
            <button type="button" onClick={() => onDelete(note)} aria-label="Remove from the board" className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {editable ? (
          <span
            data-no-drag
            role="button"
            tabIndex={-1}
            aria-label="Drag to resize"
            title="Drag to resize"
            onPointerDown={(event) => {
              event.stopPropagation();
              begin("resize")(event);
            }}
            className={cn(
              "absolute -bottom-1 -right-1 h-5 w-5 cursor-nwse-resize border border-border bg-card transition-opacity",
              selected ? "opacity-100" : "opacity-0 group-hover:opacity-100",
            )}
          >
            <span aria-hidden="true" className="absolute bottom-1 right-1 h-2 w-2 border-b border-r border-muted-foreground" />
          </span>
        ) : null}
      </article>
    </div>
  );
}