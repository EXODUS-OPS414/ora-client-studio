import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, RefreshCw } from "lucide-react";
import {
  addBoardNote,
  addBoardPhotos,
  deleteBoardNote,
  getStudioBoard,
  updateBoardLayout,
  updateBoardNote,
} from "@/lib/studio-fns";
import { StudioShell } from "@/components/studio/StudioShell";
import { BoardCanvas } from "@/components/studio/whiteboard/BoardCanvas";
import { BoardComposer } from "@/components/studio/whiteboard/BoardComposer";
import { nextSpot } from "@/components/studio/whiteboard/board-layout";
import { ConfirmShare } from "@/components/workflow/ConfirmShare";

export const Route = createFileRoute("/_authed/studio/whiteboard")({
  head: () => ({ meta: [{ title: "Whiteboard — ORA Collective Studios" }] }),
  component: StudioWhiteboardPage,
});

function StudioWhiteboardPage() {
  const { user } = Route.useRouteContext();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getStudioBoard({ data: {} });
      setNotes(response.notes ?? []);
      setError("");
    } catch (err) {
      setError(err?.message || "Could not load the board.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work) => {
    try {
      await work();
      await load();
    } catch (err) {
      setError(err?.message || "That change could not be saved.");
    }
  };

  // The wall keeps the new position straight away, then it is saved: a note never jumps back.
  const applyLayout = async (items) => {
    setNotes((prev) =>
      prev.map((note) => {
        const item = items.find((entry) => entry.id === note.id);
        return item ? { ...note, ...item } : note;
      }),
    );
    try {
      await updateBoardLayout({ data: { items } });
    } catch (err) {
      setError(err?.message || "That position could not be saved.");
      await load();
    }
  };

  const editNote = async (id, values) => {
    setNotes((prev) => prev.map((note) => (note.id === id ? { ...note, ...values } : note)));
    try {
      await updateBoardNote({ data: { id, ...values } });
    } catch (err) {
      setError(err?.message || "That note could not be saved.");
      await load();
    }
  };

  const addNoteAt = (spot) =>
    run(() =>
      addBoardNote({
        data: { kind: "note", title: "New note", body: "", pos_x: spot.x, pos_y: spot.y, width: 300 },
      }),
    );

  const shareNote = (note) =>
    note.shared && !note.needs_share_confirmation
      ? run(() => updateBoardNote({ data: { id: note.id, shared: false } }))
      : setSharing(note);

  return (
    <StudioShell user={user} allowStaff>
      <div className="mx-auto max-w-[1400px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Whiteboard</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              Where concepts get worked out.
            </h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted-foreground">
              One wall, as big as you need: move things around, size them, type straight onto it, and pin photos by the
              handful. Notes stay inside the studio unless you share one, which asks you to confirm first.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_320px] lg:items-start">
          <div>
            {loading ? (
              <div className="h-[68vh] min-h-[440px] animate-pulse border border-border bg-card" />
            ) : (
              <BoardCanvas
                notes={notes}
                editable
                empty="Nothing pinned yet. Double-click the wall to write something, or pin a photo on the right."
                toolbar={
                  <button
                    type="button"
                    onClick={() => addNoteAt(nextSpot(notes))}
                    className="inline-flex min-h-[36px] items-center gap-2 border border-border px-2.5 text-[11.5px] transition-colors hover:border-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    New note
                  </button>
                }
                onLayout={applyLayout}
                onEdit={editNote}
                onDelete={(note) => run(() => deleteBoardNote({ data: { id: note.id } }))}
                onShare={shareNote}
                onAddNote={addNoteAt}
              />
            )}
          </div>

          <ConfirmShare
            open={!!sharing}
            onOpenChange={(open) => (open ? null : setSharing(null))}
            title={sharing?.title}
            recipient="Every signed-in client account on the ORA portal"
            detail="It is not tied to any project. You can make it internal again at any time."
            confirmLabel="Share with every client"
            onConfirm={() => {
              const note = sharing;
              setSharing(null);
              run(() => updateBoardNote({ data: { id: note.id, shared: true, confirm_audience: "all_clients" } }));
            }}
          />

          <BoardComposer
            notes={notes}
            onAdd={async (values) => {
              await run(() => addBoardNote({ data: values }));
              return true;
            }}
            onAddPhotos={async (values) => {
              try {
                const result = await addBoardPhotos({ data: values });
                if (result?.ok === false) {
                  setError(result.message);
                  return false;
                }
                await load();
                return true;
              } catch (err) {
                setError(err?.message || "Those photos could not be pinned.");
                return false;
              }
            }}
          />
        </div>
      </div>
    </StudioShell>
  );
}