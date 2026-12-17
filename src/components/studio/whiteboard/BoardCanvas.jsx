import { useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { CanvasNote } from "@/components/studio/whiteboard/CanvasNote";
import { MAX_WIDTH, MIN_WIDTH, SURFACE, clamp, positionOf, widthOf, zOf } from "@/components/studio/whiteboard/board-layout";

// The studio wall: one big surface you scroll in both directions, where everything can be moved,
// resized and written on. Read-only viewers (a client's board) scroll it too, but nothing moves.
export function BoardCanvas({ notes = [], editable = false, empty, onLayout, onEdit, onDelete, onShare, onApprove, onAddNote, toolbar, panel }) {
  const scrollerRef = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState("");
  const [live, setLive] = useState({});
  const liveRef = useRef({});
  const dragRef = useRef(null);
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

  const beginDrag = (id, mode) => {
    if (!editable) return;
    const item = placed.find((entry) => entry.note.id === id);
    if (!item) return;
    // Whatever you pick up comes to the front, so it is never dragged underneath something else.
    const raised = placed.reduce((max, entry) => Math.max(max, entry.z), 0) + 1;
    dragRef.current = { id, mode, originX: item.x, originY: item.y, originWidth: item.width, surface, raised };
    liveRef.current = { ...liveRef.current, [id]: { x: item.x, y: item.y, width: item.width, z: raised } };
    setLive(liveRef.current);
  };

  // The board keeps up with the pointer, scrolling itself when the pointer reaches an edge so an
  // item can travel past the part of the wall you can see.
  const dragTo = (id, mode, dx, dy, clientX, clientY) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== id) return;
    const next =
      mode === "resize"
        ? { x: drag.originX, y: drag.originY, width: clamp(drag.originWidth + dx, MIN_WIDTH, MAX_WIDTH), z: drag.raised }
        : {
            x: clamp(drag.originX + dx, 0, drag.surface.w - 140),
            y: clamp(drag.originY + dy, 0, drag.surface.h - 90),
            width: drag.originWidth,
            z: drag.raised,
          };
    liveRef.current = { ...liveRef.current, [id]: next };
    setLive(liveRef.current);

    const scroller = scrollerRef.current;
    if (!scroller) return;
    const rect = scroller.getBoundingClientRect();
    const edge = 64;
    if (clientX > rect.right - edge) scroller.scrollLeft += 18;
    else if (clientX < rect.left + edge) scroller.scrollLeft -= 18;
    if (clientY > rect.bottom - edge) scroller.scrollTop += 18;
    else if (clientY < rect.top + edge) scroller.scrollTop -= 18;
  };

  const endDrag = (id) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== id) return;
    dragRef.current = null;
    const moved = liveRef.current[id];
    // A plain click is not a move: only a real change is worth saving.
    const shifted =
      moved &&
      (Math.abs(moved.x - drag.originX) > 1 || Math.abs(moved.y - drag.originY) > 1 || Math.abs(moved.width - drag.originWidth) > 1);
    if (shifted && onLayout) {
      onLayout([
        {
          id,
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

  // A mouse drag on the bare surface walks the wall around; on a phone the board scrolls itself.
  const startPan = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (event.target !== event.currentTarget) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const el = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    const left = scroller.scrollLeft;
    const top = scroller.scrollTop;
    const move = (e) => {
      scroller.scrollLeft = left - (e.clientX - startX);
      scroller.scrollTop = top - (e.clientY - startY);
    };
    const stop = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", stop);
      el.removeEventListener("pointercancel", stop);
      setPanning(false);
    };
    setPanning(true);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  };

  const addHere = (event) => {
    if (!editable || !onAddNote || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onAddNote({
      x: Math.max(0, Math.round(event.clientX - rect.left - 150)),
      y: Math.max(0, Math.round(event.clientY - rect.top - 40)),
    });
  };

  return (
    <div className={expanded ? "fixed inset-0 z-[60] flex flex-col bg-background p-3" : "relative"}>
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
            className={cn(
              "inline-flex min-h-[36px] items-center gap-2 border px-2.5 text-[11.5px] transition-colors",
              expanded ? "border-foreground bg-foreground text-primary-foreground" : "border-border hover:border-foreground",
            )}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
            {expanded ? "Exit full screen" : "Expand the wall"}
          </button>
        </div>
      </div>

      <div className={expanded ? "flex min-h-0 flex-1 flex-col gap-4 lg:flex-row" : ""}>
        <div className={expanded ? "flex min-h-0 flex-1 flex-col" : ""}>
          <div
            ref={scrollerRef}
            className={cn(
              "overflow-auto border border-border bg-card shadow-[inset_0_0_90px_rgba(0,0,0,0.06)]",
              expanded ? "min-h-[360px] flex-1" : "h-[68vh] min-h-[440px]",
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
                  onDragStart={beginDrag}
                  onDragMove={dragTo}
                  onDragEnd={endDrag}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onShare={onShare}
                  onApprove={onApprove}
                />
              ))}
              {!notes.length ? (
                <p className="font-marker absolute left-10 top-10 max-w-[36ch] text-[22px] leading-tight text-muted-foreground">{empty}</p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Full screen keeps the way to add things beside the wall, so nothing is out of reach. */}
        {expanded && panel ? <div className="min-h-0 overflow-auto lg:w-[340px] lg:shrink-0">{panel}</div> : null}
      </div>
    </div>
  );
}