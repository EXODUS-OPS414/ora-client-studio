import { useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CanvasNote } from "@/components/studio/whiteboard/CanvasNote";
import { MAX_WIDTH, MIN_WIDTH, SURFACE, clamp, positionOf, widthOf, zOf } from "@/components/studio/whiteboard/board-layout";

// The studio wall: one big surface you scroll in both directions, where everything can be moved,
// resized and written on. Read-only viewers (the client studio board) scroll it too, but nothing moves.
export function BoardCanvas({ notes = [], editable = false, empty, onLayout, onEdit, onDelete, onShare, onAddNote, toolbar }) {
  const scrollerRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState("");
  const [live, setLive] = useState({});
  const liveRef = useRef({});
  const dragRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [panning, setPanning] = useState(false);

  const placed = notes.map((note, index) => {
    const spot = positionOf(note, index);
    const position = live[note.id] ?? spot;
    return { note, x: position.x, y: position.y, width: live[note.id]?.width ?? widthOf(note), z: live[note.id]?.z ?? zOf(note) };
  });

  const surface = {
    w: Math.max(SURFACE.w, ...placed.map((item) => item.x + item.width + 260)),
    h: Math.max(SURFACE.h, ...placed.map((item) => item.y + 460)),
  };

  const startDrag = (id, kind, event) => {
    if (!editable) return;
    const item = placed.find((entry) => entry.note.id === id);
    if (!item) return;
    event.preventDefault();
    setSelected(id);
    // Whatever you pick up comes to the front, so it is never dragged underneath something else.
    const raised = placed.reduce((max, entry) => Math.max(max, entry.z), 0) + 1;
    dragRef.current = { id, kind, startX: event.clientX, startY: event.clientY, originX: item.x, originY: item.y, originWidth: item.width, surface, raised };
    liveRef.current = { ...liveRef.current, [id]: { x: item.x, y: item.y, width: item.width, z: raised } };
    setLive(liveRef.current);
    setDragging(true);
  };

  // Moving or resizing: the board keeps up, scrolling itself when the pointer reaches an edge so an
  // item can travel past the part of the wall you can see.
  useEffect(() => {
    if (!dragging) return undefined;
    const move = (event) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const next =
        drag.kind === "resize"
          ? { x: drag.originX, y: drag.originY, width: clamp(drag.originWidth + dx, MIN_WIDTH, MAX_WIDTH), z: drag.raised }
          : {
              x: clamp(drag.originX + dx, 0, drag.surface.w - 140),
              y: clamp(drag.originY + dy, 0, drag.surface.h - 90),
              width: drag.originWidth,
              z: drag.raised,
            };
      liveRef.current = { ...liveRef.current, [drag.id]: next };
      setLive(liveRef.current);

      const scroller = scrollerRef.current;
      if (!scroller) return;
      const rect = scroller.getBoundingClientRect();
      const edge = 64;
      if (event.clientX > rect.right - edge) scroller.scrollLeft += 18;
      else if (event.clientX < rect.left + edge) scroller.scrollLeft -= 18;
      if (event.clientY > rect.bottom - edge) scroller.scrollTop += 18;
      else if (event.clientY < rect.top + edge) scroller.scrollTop -= 18;
    };
    const stop = () => {
      const drag = dragRef.current;
      dragRef.current = null;
      setDragging(false);
      const moved = drag ? liveRef.current[drag.id] : null;
      // A plain click is not a move: only a real change is worth saving.
      const shifted = moved && (Math.abs(moved.x - drag.originX) > 1 || Math.abs(moved.y - drag.originY) > 1 || Math.abs(moved.width - drag.originWidth) > 1);
      if (drag && shifted && onLayout) {
        onLayout([
          {
            id: drag.id,
            pos_x: Math.round(moved.x),
            pos_y: Math.round(moved.y),
            width: Math.round(moved.width),
            z: moved.z ?? drag.raised,
          },
        ]);
      }
      liveRef.current = {};
      setLive({});
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging, onLayout]);

  // A mouse drag on the bare surface walks the wall around; on a phone the board scrolls itself.
  const startPan = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (event.target !== event.currentTarget) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    dragRef.current = { pan: true, startX: event.clientX, startY: event.clientY, left: scroller.scrollLeft, top: scroller.scrollTop };
    setPanning(true);
  };

  useEffect(() => {
    if (!panning) return undefined;
    const move = (event) => {
      const pan = dragRef.current;
      const scroller = scrollerRef.current;
      if (!pan?.pan || !scroller) return;
      scroller.scrollLeft = pan.left - (event.clientX - pan.startX);
      scroller.scrollTop = pan.top - (event.clientY - pan.startY);
    };
    const stop = () => {
      dragRef.current = null;
      setPanning(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [panning]);

  const addHere = (event) => {
    if (!editable || !onAddNote || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onAddNote({
      x: Math.max(0, Math.round(event.clientX - rect.left - 150)),
      y: Math.max(0, Math.round(event.clientY - rect.top - 40)),
    });
  };

  return (
    <div className={expanded ? "fixed inset-0 z-50 flex flex-col bg-background p-3" : "relative"}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {editable
            ? "Drag anything to move it · corner to resize · double-click the wall to add a note."
            : "Drag the wall to look around."}
        </p>
        <div className="flex items-center gap-2">
          {toolbar}
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex min-h-[36px] items-center gap-2 border border-border px-2.5 text-[11.5px] transition-colors hover:border-foreground"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {expanded ? "Close the wall" : "Expand the wall"}
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className={cn(
          "overflow-auto border border-border bg-card shadow-[inset_0_0_90px_rgba(0,0,0,0.06)]",
          expanded ? "flex-1" : "h-[68vh] min-h-[440px]",
          panning ? "cursor-grabbing" : "cursor-grab",
        )}
      >
        <div
          className="relative"
          style={{ width: surface.w, height: surface.h }}
          onPointerDown={startPan}
          onDoubleClick={addHere}
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected("");
          }}
        >
          {placed.map((item) => (
            <CanvasNote
              key={item.note.id}
              item={item}
              editable={editable}
              selected={selected === item.note.id}
              onSelect={setSelected}
              onDragStart={startDrag}
              onEdit={onEdit}
              onDelete={onDelete}
              onShare={onShare}
            />
          ))}
          {!notes.length ? (
            <p className="font-marker absolute left-10 top-10 max-w-[36ch] text-[22px] leading-tight text-muted-foreground">{empty}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}