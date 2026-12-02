import { Image } from "@/components/ui/image";
import { WHITEBOARD_KIND_LABEL } from "@/lib/productionStages";

export function BoardNoteCard({ note, actions }) {
  return (
    <article className="mb-4 break-inside-avoid border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          {WHITEBOARD_KIND_LABEL[note.kind] ?? note.kind}
        </span>
        {note.project_code ? (
          <span className="text-[10.5px] text-muted-foreground">{note.project_code}</span>
        ) : null}
      </div>

      <h3 className="mt-2 font-display text-[20px] leading-tight tracking-[-0.01em]">{note.title}</h3>
      {note.body ? (
        <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-muted-foreground">{note.body}</p>
      ) : null}
      {note.imageUrl ? (
        <Image
          src={note.imageUrl}
          alt={note.title}
          fittingType="fit"
          className="mt-3 w-full border border-border"
        />
      ) : null}

      <p className="mt-3 text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
        {note.author_name || "Studio"}
        {actions ? (note.shared ? " · Shared" : " · Internal") : null}
      </p>

      {actions ? <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">{actions}</div> : null}
    </article>
  );
}