import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw } from "lucide-react";
import {
  addBoardNote,
  addBoardPhotos,
  deleteBoardNote,
  getBoardProjects,
  getStudioBoard,
  updateBoardLayout,
  updateBoardNote,
} from "@/lib/studio-fns";
import { StudioShell } from "@/components/studio/StudioShell";
import { BoardCanvas } from "@/components/studio/whiteboard/BoardCanvas";
import { BoardComposer } from "@/components/studio/whiteboard/BoardComposer";
import { nextSpot } from "@/components/studio/whiteboard/board-layout";

export const Route = createFileRoute("/_authed/studio/whiteboard")({
  validateSearch: (search) => ({ board: typeof search.board === "string" ? search.board : undefined }),
  head: () => ({ meta: [{ title: "Whiteboard — ORA Collective Studios" }] }),
  component: StudioWhiteboardPage,
});

// The studio's own wall: notes that belong to no client, kept out of every client's view.
const STUDIO_BOARD = { id: "studio", project_code: "", title: "Studio only", client_name: "Studio board" };

function StudioWhiteboardPage() {
  const { user } = Route.useRouteContext();
  const { board: boardId } = Route.useSearch();
  const [boards, setBoards] = useState([]);
  const [boardsReady, setBoardsReady] = useState(false);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const board = boardId === STUDIO_BOARD.id ? STUDIO_BOARD : boards.find((entry) => entry.id === boardId) ?? null;
  const projectId = board && board.id !== STUDIO_BOARD.id ? board.id : "";

  const loadBoards = useCallback(async () => {
    try {
      const response = await getBoardProjects({ data: {} });
      setBoards(response.boards ?? []);
    } catch (err) {
      setError(err?.message || "Could not load the boards.");
    } finally {
      setBoardsReady(true);
    }
  }, []);

  const loadNotes = useCallback(async (project) => {
    setLoading(true);
    try {
      const response = await getStudioBoard({ data: project ? { project_id: project } : {} });
      setNotes(response.notes ?? []);
      setError("");
    } catch (err) {
      setError(err?.message || "Could not load this board.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    if (boardId) loadNotes(projectId);
    else {
      setNotes([]);
      setLoading(false);
    }
  }, [boardId, projectId, loadNotes]);

  const refresh = async () => {
    await Promise.all([loadNotes(projectId), loadBoards()]);
  };

  const run = async (work) => {
    try {
      await work();
      await refresh();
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
      await loadNotes(projectId);
    }
  };

  const editNote = async (id, values) => {
    setNotes((prev) => prev.map((note) => (note.id === id ? { ...note, ...values } : note)));
    try {
      await updateBoardNote({ data: { id, ...values } });
    } catch (err) {
      setError(err?.message || "That note could not be saved.");
      await loadNotes(projectId);
    }
  };

  const placement = { project_id: projectId, project_code: board?.project_code || "" };

  const addNoteAt = (spot) =>
    run(() =>
      addBoardNote({
        data: {
          kind: "note",
          title: "New note",
          body: "",
          visibility: "internal",
          pos_x: spot.x,
          pos_y: spot.y,
          width: 300,
          ...placement,
        },
      }),
    );

  const composer = board ? (
    <BoardComposer
      clientName={board.client_name}
      scoped={!!projectId}
      notes={notes}
      onAdd={async (values) => {
        await run(() => addBoardNote({ data: { ...values, ...placement } }));
        return true;
      }}
      onAddPhotos={async (values) => {
        try {
          const result = await addBoardPhotos({ data: { ...values, ...placement } });
          if (result?.ok === false) {
            setError(result.message);
            return false;
          }
          await refresh();
          return true;
        } catch (err) {
          setError(err?.message || "Those photos could not be pinned.");
          return false;
        }
      }}
    />
  ) : null;

  const visible = notes.filter((note) => note.visibility === "client").length;

  return (
    <StudioShell user={user} allowStaff>
      <div className="mx-auto max-w-[1400px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Whiteboard</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              {board ? board.client_name || board.title : "One board per client."}
            </h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted-foreground">
              {board
                ? "Drag anything to move it, pull the corner to resize. Nothing here reaches the client until you mark it visible, and anything they add waits for you to keep it."
                : "Pick a client to open their board. Each client only ever sees their own, and only the pieces you have marked visible."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {board ? (
              <Link
                to="/studio/whiteboard"
                search={{}}
                className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                All boards
              </Link>
            ) : null}
            <button
              type="button"
              onClick={refresh}
              className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

        {!board ? (
          !boardsReady ? (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-[112px] animate-pulse border border-border bg-card" />
              ))}
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-muted-foreground">Client boards</p>
                {boards.length ? (
                  <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {boards.map((entry) => (
                      <li key={entry.id}>
                        <Link
                          to="/studio/whiteboard"
                          search={{ board: entry.id }}
                          className="block h-full border border-border bg-card p-4 transition-colors hover:border-foreground"
                        >
                          <p className="text-[10.5px] uppercase tracking-[0.2em] text-muted-foreground">{entry.project_code}</p>
                          <h2 className="mt-1.5 font-display text-[20px] leading-snug">{entry.client_name || entry.title}</h2>
                          <p className="mt-1 truncate text-[12px] text-muted-foreground">{entry.title}</p>
                          {entry.pending ? (
                            <p className="mt-3 inline-flex border border-foreground/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.14em]">
                              {entry.pending} from client
                            </p>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 border border-border bg-card p-4 text-[12.5px] text-muted-foreground">
                    No client boards yet. A board appears for every project that comes in.
                  </p>
                )}
              </div>
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-muted-foreground">Not for a client</p>
                <Link
                  to="/studio/whiteboard"
                  search={{ board: STUDIO_BOARD.id }}
                  className="mt-3 block border border-border bg-card p-4 transition-colors hover:border-foreground"
                >
                  <h2 className="font-display text-[20px] leading-snug">Studio board</h2>
                  <p className="mt-1 text-[12px] text-muted-foreground">Your own notes. No client ever sees this one.</p>
                </Link>
              </div>
            </div>
          )
        ) : (
          <>
            <p className="mt-3 text-[11.5px] text-muted-foreground">
              {projectId ? `${board.project_code} · ${board.title} · client sees ${visible} of ${notes.length} pieces` : "Studio only — nothing here is visible to a client"}
            </p>
            <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_320px] lg:items-start">
              {loading ? (
                <div className="h-[68vh] min-h-[440px] animate-pulse border border-border bg-card" />
              ) : (
                <BoardCanvas
                  notes={notes}
                  editable
                  panel={composer}
                  empty="Nothing pinned yet. Double-click the wall to write something, or pin a photo on the right."
                  toolbar={
                    <button
                      type="button"
                      onClick={() => addNoteAt(nextSpot(notes))}
                      className="inline-flex min-h-[36px] items-center gap-2 border border-border px-2.5 text-[11.5px] transition-colors hover:border-foreground"
                    >
                      New note
                    </button>
                  }
                  onLayout={applyLayout}
                  onEdit={editNote}
                  onDelete={(note) => run(() => deleteBoardNote({ data: { id: note.id } }))}
                  onShare={
                    projectId
                      ? (note) =>
                          run(() =>
                            updateBoardNote({
                              data: { id: note.id, visibility: note.visibility === "client" ? "internal" : "client" },
                            }),
                          )
                      : undefined
                  }
                  onApprove={(note) => run(() => updateBoardNote({ data: { id: note.id, review_status: "approved" } }))}
                  onAddNote={addNoteAt}
                />
              )}
              {composer}
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}