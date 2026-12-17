import { Image } from "@/components/ui/image";
import { WHITEBOARD_KIND_LABEL } from "@/lib/productionStages";

// A note keeps its angle between renders: the tilt comes from its id, never from a random value.
const tilt = (id) => {
  const sum = String(id ?? "")
    .split("")
    .reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return [-1.6, -0.8, 0.9, 1.5][sum % 4];
};

// A strip of tape holding a print to the board.
function Tape({ className }) {
  return <span aria-hidden="true" className={`pointer-events-none absolute h-5 w-14 bg-sand/90 shadow-[0_1px_2px_rgba(0,0,0,0.08)] ${className}`} />;
}

function SharedStamp() {
  return (
    <span className="font-marker inline-block -rotate-2 border border-destructive/60 px-1.5 text-[14px] uppercase tracking-[0.12em] text-destructive">
      Shared
    </span>
  );
}

// Two ways something sits on the board: a print taped up (images, mockups, swatches) or a thought
// written straight onto the surface in marker.
export function BoardNoteCard({ note, actions }) {
  const angle = tilt(note.id);
  const label = WHITEBOARD_KIND_LABEL[note.kind] ?? note.kind;
  const shared = note.shared && !note.needs_share_confirmation;
  const pinned = !!note.imageUrl;

  return (
    <article className="mb-6 break-inside-avoid" style={{ transform: `rotate(${angle}deg)` }}>
      {pinned ? (
        <div className="relative bg-card p-2.5 pb-9 shadow-[0_8px_20px_rgba(0,0,0,0.16)]">
          <Tape className="-left-5 -top-2 -rotate-12" />
          <Tape className="-right-5 -top-2 rotate-12" />
          <Image src={note.imageUrl} alt={note.title} fittingType="fit" className="w-full" />
          <p className="font-marker absolute inset-x-3 bottom-2 truncate text-[18px] leading-none text-foreground">{note.title}</p>
        </div>
      ) : (
        <div className="px-1">
          <p className="font-marker text-[14px] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
          <h3 className="font-marker mt-0.5 text-[28px] leading-[1.1] text-foreground">{note.title}</h3>
        </div>
      )}

      {note.body ? (
        <p className="font-marker mt-1.5 whitespace-pre-line px-1 text-[20px] leading-[1.25] text-foreground/85">{note.body}</p>
      ) : null}

      <div className="mt-1.5 flex flex-wrap items-center gap-2 px-1">
        <span className="font-marker text-[15px] text-muted-foreground">
          {pinned ? `${label} · ` : ""}
          {note.author_name || "Studio"}
        </span>
        {shared ? <SharedStamp /> : null}
      </div>

      {actions ? <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1">{actions}</div> : null}
    </article>
  );
}