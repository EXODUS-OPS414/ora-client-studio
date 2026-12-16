// The production board: active projects laid out by the stage their work is actually at. A project
// sits in the earliest stage that still has pieces in it, so a job blocked in artwork prep cannot
// look finished because other pieces are already in production.
import { Link } from "@tanstack/react-router";

const COLUMNS = [
  { key: "in_studio", label: "In studio", hint: "Intake, quoting and prep" },
  { key: "artwork_prep", label: "Artwork prep", hint: "Files, proofs and approval" },
  { key: "in_production", label: "In production", hint: "Decorating and assembly" },
  { key: "quality_check", label: "Quality check", hint: "Inspection before release" },
  { key: "delivery", label: "Delivery", hint: "Shipping or pickup" },
  { key: "on_hold", label: "On hold", hint: "Waiting on something" },
];

const STATUS_STAGE = {
  inquiry_received: "in_studio",
  scope_review: "in_studio",
  quote_issued: "in_studio",
  quote_accepted: "in_studio",
  payment_satisfied: "in_studio",
  creative_development: "artwork_prep",
  client_approval: "artwork_prep",
  production_authorized: "in_production",
  production: "in_production",
  quality_inspection: "quality_check",
  delivery: "delivery",
};

const ITEM_STAGES = ["in_studio", "artwork_prep", "in_production", "quality_check"];

// Where a project's work currently sits.
export function stageForProject(project) {
  if (project.status === "on_hold") return "on_hold";
  const counts = project.counts ?? {};
  const remaining = ITEM_STAGES.filter((stage) => Number(counts[stage] ?? 0) > 0);
  if (remaining.length) return remaining[0];
  return STATUS_STAGE[project.status] ?? "in_studio";
}

const shortDate = (iso) => {
  if (!iso) return "";
  try {
    return new Date(`${String(iso).slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  } catch {
    return String(iso).slice(0, 10);
  }
};

export function ProductionBoard({ projects = [], loading = false }) {
  const grouped = Object.fromEntries(COLUMNS.map((column) => [column.key, []]));
  for (const project of projects) grouped[stageForProject(project)].push(project);
  for (const key of Object.keys(grouped)) {
    grouped[key].sort((a, b) => String(a.next_action_due || "9999").localeCompare(String(b.next_action_due || "9999")));
  }
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="border border-border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-[11px] uppercase tracking-[0.18em]">Production board</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Active projects by the stage their work is at. Open a project to move it on.
          </p>
        </div>
        <span className="text-[11px] tabular-nums text-muted-foreground">{projects.length} active</span>
      </header>

      {loading ? (
        <div className="flex gap-px bg-border p-px">
          {COLUMNS.map((column) => (
            <div key={column.key} className="h-[220px] min-w-[200px] flex-1 animate-pulse bg-background" />
          ))}
        </div>
      ) : (
        <div className="flex gap-px overflow-x-auto bg-border p-px">
          {COLUMNS.map((column) => {
            const cards = grouped[column.key];
            return (
              <div key={column.key} className="min-w-[200px] flex-1 bg-background">
                <div className="border-b border-border px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-[10.5px] uppercase tracking-[0.16em]">{column.label}</p>
                    <span className="text-[10.5px] tabular-nums text-muted-foreground">{cards.length}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{column.hint}</p>
                </div>
                {cards.length ? (
                  cards.map((project) => <BoardCard key={project.id} project={project} today={today} />)
                ) : (
                  <p className="px-3 py-4 text-[10.5px] text-muted-foreground">Nothing here.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function BoardCard({ project, today }) {
  const due = project.next_action_due ? String(project.next_action_due).slice(0, 10) : "";
  const overdue = due && due < today;
  const pieces = project.counts?.total ? `${project.counts.total} pcs` : project.quantity_range || "";
  return (
    <Link
      to="/studio/projects/$code"
      params={{ code: project.project_code }}
      className="block border-b border-border px-3 py-3 transition-colors hover:bg-secondary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-foreground"
    >
      <p className="font-mono text-[10px] text-muted-foreground">{project.project_code}</p>
      <p className="mt-1 text-[12.5px] leading-snug">{project.title}</p>
      <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">{project.organization_name || project.client_name}</p>
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
        <span>{pieces}</span>
        {due ? <span className={overdue ? "text-destructive" : undefined}>{overdue ? "Overdue" : `Due ${shortDate(due)}`}</span> : null}
      </div>
    </Link>
  );
}