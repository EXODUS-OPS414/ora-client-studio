import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { addBoardNote, deleteBoardNote, getStudioBoard, updateBoardNote } from "@/lib/studio-fns";
import { StudioShell } from "@/components/studio/StudioShell";
import { BoardGrid } from "@/components/studio/whiteboard/BoardGrid";
import { BoardComposer } from "@/components/studio/whiteboard/BoardComposer";

export const Route = createFileRoute("/_authed/studio/whiteboard")({
  head: () => ({ meta: [{ title: "Whiteboard — ORA Collective Studios" }] }),
  component: StudioWhiteboardPage,
});

function StudioWhiteboardPage() {
  const { user } = Route.useRouteContext();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  return (
    <StudioShell user={user} allowStaff>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Whiteboard</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              Where concepts get worked out.
            </h1>
            <p className="mt-2 max-w-[60ch] text-[12.5px] leading-relaxed text-muted-foreground">
              Brain-dump concepts, sketches, mockups and notes. Anything shared appears on the client-facing studio
              board in real time.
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
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1].map((key) => (
                  <div key={key} className="h-[180px] animate-pulse border border-border bg-card" />
                ))}
              </div>
            ) : (
              <BoardGrid
                notes={notes}
                empty="Nothing pinned yet. Add the first concept on the right."
                renderActions={(note) => (
                  <>
                    <button
                      type="button"
                      onClick={() => run(() => updateBoardNote({ data: { id: note.id, shared: !note.shared } }))}
                      className="inline-flex min-h-[32px] items-center border border-border px-2.5 text-[11px] transition-colors hover:border-foreground"
                    >
                      {note.shared ? "Make internal" : "Share with clients"}
                    </button>
                    <button
                      type="button"
                      onClick={() => run(() => deleteBoardNote({ data: { id: note.id } }))}
                      className="inline-flex min-h-[32px] items-center border border-border px-2.5 text-[11px] text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
                    >
                      Remove
                    </button>
                  </>
                )}
              />
            )}
          </div>

          <BoardComposer
            onAdd={async (values) => {
              await run(() => addBoardNote({ data: values }));
              return true;
            }}
          />
        </div>
      </div>
    </StudioShell>
  );
}