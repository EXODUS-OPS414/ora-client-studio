// One project on the production board: a card that opens the project, with a grip to drag it into
// another stage. The grip is separate from the link so a click still opens the project.
import { Link } from "@tanstack/react-router";
import { GripVertical } from "lucide-react";
import { cn } from "@/lib/utils";

const shortDate = (iso) => {
  if (!iso) return "";
  try {
    return new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  } catch {
    return String(iso).slice(0, 10);
  }
};

export function KanbanCard({ project, handleProps, movable = false, isDragging = false, busy = false, hint = "", today = "" }) {
  const due = project.next_action_due ? String(project.next_action_due).slice(0, 10) : "";
  const overdue = due && today && due < today;
  const pieces = project.counts?.total ? `${project.counts.total} pcs` : project.quantity_range || "";

  return (
    <article
      className={cn(
        "flex items-start gap-1 border-b border-border bg-card transition-colors",
        isDragging && "border-foreground shadow-lg",
        busy && "opacity-60",
      )}
      aria-busy={busy || undefined}
    >
      <Link
        to="/studio/projects/$code"
        params={{ code: project.project_code }}
        className="min-w-0 flex-1 px-3 py-3 transition-colors hover:bg-secondary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground"
      >
        <p className="font-mono text-[10px] text-muted-foreground">{project.project_code}</p>
        <p className="mt-1 text-[12.5px] leading-snug">{project.title}</p>
        <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">{project.organization_name || project.client_name}</p>
        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span>{pieces}</span>
          {due ? <span className={overdue ? "text-destructive" : undefined}>{overdue ? "Overdue" : `Due ${shortDate(due)}`}</span> : null}
        </div>
        {hint ? <p className="mt-1.5 text-[10px] text-muted-foreground">{hint}</p> : null}
      </Link>
      {movable ? (
        <button
          type="button"
          {...handleProps}
          disabled={busy}
          aria-label={`Move ${project.project_code} to another stage`}
          title="Drag to another stage"
          className="mt-2 mr-1 shrink-0 cursor-grab p-1.5 text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground active:cursor-grabbing disabled:cursor-not-allowed"
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </article>
  );
}