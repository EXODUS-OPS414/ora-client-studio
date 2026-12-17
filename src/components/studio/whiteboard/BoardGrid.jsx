import { BoardNoteCard } from "@/components/studio/whiteboard/BoardNoteCard";

// The studio wall: a framed white surface you attach things to, with the marker tray beneath it.
export function BoardGrid({ notes, renderActions, empty }) {
  return (
    <div>
      <div className="relative min-h-[420px] border border-border bg-card px-4 py-7 shadow-[inset_0_0_90px_rgba(0,0,0,0.07)] sm:px-7 sm:py-9">
        {notes.length ? (
          <div className="columns-1 gap-5 sm:columns-2">
            {notes.map((note) => (
              <BoardNoteCard key={note.id} note={note} actions={renderActions ? renderActions(note) : null} />
            ))}
          </div>
        ) : (
          <p className="font-marker py-20 text-center text-[24px] leading-tight text-muted-foreground">{empty}</p>
        )}
      </div>
      <div className="h-2 border-x border-b border-border bg-sand" aria-hidden="true" />
    </div>
  );
}