import { BoardNoteCard } from "@/components/studio/whiteboard/BoardNoteCard";

export function BoardGrid({ notes, renderActions, empty }) {
  if (!notes.length) {
    return (
      <div className="border border-dashed border-border bg-card px-5 py-10 text-center">
        <p className="text-[12.5px] text-muted-foreground">{empty}</p>
      </div>
    );
  }

  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
      {notes.map((note) => (
        <BoardNoteCard key={note.id} note={note} actions={renderActions ? renderActions(note) : null} />
      ))}
    </div>
  );
}