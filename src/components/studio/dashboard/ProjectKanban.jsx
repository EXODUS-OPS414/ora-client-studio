// The production board: active projects laid out by the stage their work is at, and draggable
// between stages. Dropping a card moves that project's pieces into the stage, so the board is a
// real production action rather than a second place to plan the same work. A card with no pieces
// yet has nothing to move, so it says so instead of pretending.
import { useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { BOARD_COLUMNS, stageForProject } from "@/lib/productionStages";
import { KanbanCard } from "@/components/studio/dashboard/KanbanCard";
import { cn } from "@/lib/utils";

const hasPieces = (project) => Number(project.counts?.total ?? 0) > 0;

export function ProjectKanban({ projects = [], loading = false, onMove }) {
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  const grouped = Object.fromEntries(BOARD_COLUMNS.map((column) => [column.key, []]));
  for (const project of projects) {
    const key = stageForProject(project);
    (grouped[key] ?? grouped.in_studio).push(project);
  }
  for (const cards of Object.values(grouped)) {
    cards.sort((a, b) => String(a.next_action_due || "9999").localeCompare(String(b.next_action_due || "9999")));
  }

  const handleDragEnd = async (result) => {
    const { draggableId, source, destination } = result;
    if (!destination || destination.droppableId === source.droppableId) return;
    const project = projects.find((item) => item.id === draggableId);
    if (!project) return;
    setBusy(project.id);
    setNotice("");
    try {
      const outcome = await onMove(project, destination.droppableId);
      if (outcome?.message) setNotice(outcome.message);
    } catch (error) {
      setNotice(error?.message || "Could not move that project.");
    } finally {
      setBusy("");
    }
  };

  const head = (column, count) => (
    <div className="border-b border-border px-3 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[10.5px] uppercase tracking-[0.16em]">{column.label}</p>
        <span className="text-[10.5px] tabular-nums text-muted-foreground">{count}</span>
      </div>
      <p className="mt-0.5 text-[10px] text-muted-foreground">{column.hint}</p>
    </div>
  );

  const hintFor = (column, project) => {
    if (!column.droppable) return "Set from the project's actions";
    return hasPieces(project) ? "" : "No pieces yet";
  };

  return (
    <section className="border border-border bg-card" aria-label="Production board">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-[11px] uppercase tracking-[0.18em]">Production board</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Drag a project by its handle to move its pieces to another stage.
          </p>
        </div>
        <span className="text-[11px] tabular-nums text-muted-foreground">{projects.length} active</span>
      </header>

      {notice ? (
        <p role="status" className="border-b border-border bg-secondary/50 px-4 py-2 text-[11px] leading-relaxed">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="flex gap-px bg-border p-px">
          {BOARD_COLUMNS.map((column) => (
            <div key={column.key} className="h-[220px] min-w-[200px] flex-1 animate-pulse bg-background" />
          ))}
        </div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex gap-px overflow-x-auto bg-border p-px">
            {BOARD_COLUMNS.map((column) => {
              const cards = grouped[column.key];

              if (!column.droppable) {
                return (
                  <div key={column.key} className="min-w-[220px] flex-1 bg-background">
                    {head(column, cards.length)}
                    {cards.length ? (
                      cards.map((project) => (
                        <KanbanCard key={project.id} project={project} today={today} hint={hintFor(column, project)} />
                      ))
                    ) : (
                      <p className="px-3 py-4 text-[10.5px] text-muted-foreground">Nothing here.</p>
                    )}
                  </div>
                );
              }

              return (
                <Droppable droppableId={column.key} key={column.key}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn("min-w-[220px] flex-1 bg-background", snapshot.isDraggingOver && "bg-secondary/60")}
                    >
                      {head(column, cards.length)}
                      {cards.length ? (
                        cards.map((project, index) => {
                          const movable = hasPieces(project);
                          return (
                            <Draggable
                              key={project.id}
                              draggableId={project.id}
                              index={index}
                              isDragDisabled={!movable || busy === project.id}
                            >
                              {(draggable, dragging) => (
                                <div ref={draggable.innerRef} {...draggable.draggableProps} style={draggable.draggableProps.style}>
                                  <KanbanCard
                                    project={project}
                                    today={today}
                                    movable={movable}
                                    handleProps={movable ? draggable.dragHandleProps : undefined}
                                    isDragging={dragging.isDragging}
                                    busy={busy === project.id}
                                    hint={hintFor(column, project)}
                                  />
                                </div>
                              )}
                            </Draggable>
                          );
                        })
                      ) : (
                        <p className="px-3 py-4 text-[10.5px] text-muted-foreground">Nothing here.</p>
                      )}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              );
            })}
          </div>
        </DragDropContext>
      )}
    </section>
  );
}