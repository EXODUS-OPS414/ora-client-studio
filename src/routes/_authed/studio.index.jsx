import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Check, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { studioUpdateTask } from "@/lib/server-fns";
import { formatDate, isOverdue, relativeDays } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";

export const Route = createFileRoute("/_authed/studio/")({
  head: () => ({ meta: [{ title: "Command centre — ORA Collective Studios" }] }),
  component: StudioOverviewPage,
});

function Kpi({ label, value, hint }) {
  return (
    <div className="border border-border bg-card p-4">
      <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-[34px] leading-none">{value}</p>
      {hint ? <p className="mt-1.5 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Queue({ title, count, children, empty }) {
  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">{title}</h2>
        <span className="text-[11px] tabular-nums text-muted-foreground">{count}</span>
      </header>
      {count === 0 ? <p className="px-4 py-4 text-[12px] text-muted-foreground">{empty}</p> : children}
    </section>
  );
}

function ProjectRow({ project }) {
  return (
    <Link
      to="/studio/projects/$code"
      params={{ code: project.project_code }}
      className="flex items-start justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0 transition-colors hover:bg-background"
    >
      <div className="min-w-0">
        <p className="truncate text-[12.5px] font-medium">{project.title}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {project.project_code} · {project.client_name}
          {project.organization_name ? ` · ${project.organization_name}` : ""}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <StatusBadge status={project.status} />
        <p className="mt-1 text-[10.5px] text-muted-foreground">
          {isOverdue(project.next_action_due) ? "Follow-up due" : relativeDays(project.next_action_due)}
        </p>
      </div>
    </Link>
  );
}

export function StudioOverviewPage() {
  const { user } = Route.useRouteContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [inquiries, followUps, tasks, failures, counts] = await Promise.all([
        base44.entities.Project.filter({ status: "inquiry_received" }, { sort: "submitted_at", limit: 6 }),
        base44.entities.Project.filter({ next_action_due: { $lte: new Date().toISOString() } }, { sort: "next_action_due", limit: 6 }),
        base44.entities.StudioTask.filter({ status: "open" }, { sort: "due_date", limit: 6 }),
        base44.entities.AutomationLog.filter({ status: "failed" }, { sort: "-created_date", limit: 4 }),
        Promise.all([
          base44.entities.Project.count({ status: "inquiry_received" }),
          base44.entities.Project.count({ status: "scope_review" }),
          base44.entities.Project.count({ status: "quote_issued" }),
          base44.entities.Project.count({ status: "production" }),
          base44.entities.StudioMessage.count({ status: "new" }),
        ]),
      ]);
      setData({
        inquiries: inquiries.items ?? [],
        followUps: followUps.items ?? [],
        tasks: tasks.items ?? [],
        failures: failures.items ?? [],
        counts,
      });
    } catch (err) {
      setError(err?.message || "Could not load the command centre.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const completeTask = async (id) => {
    await studioUpdateTask({ data: { id, status: "done" } });
    load();
  };

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Command centre</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              What needs attention today.
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
            <Link
              to="/studio/inquiries"
              className="inline-flex min-h-[40px] items-center gap-2 bg-foreground px-4 text-[12px] text-primary-foreground"
            >
              All projects
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

        {!data ? (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((key) => (
              <div key={key} className="h-[104px] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Kpi label="New inquiries" value={data.counts[0]} hint="Awaiting first review" />
              <Kpi label="In scope review" value={data.counts[1]} hint="Pricing and garment selection" />
              <Kpi label="Quotes out" value={data.counts[2]} hint="Awaiting client acceptance" />
              <Kpi label="In production" value={data.counts[3]} hint="Verified production only" />
              <Kpi label="Studio messages" value={data.counts[4]} hint="Unhandled client messages" />
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <Queue title="New inquiries" count={data.inquiries.length} empty="No unopened inquiries.">
                <div>{data.inquiries.map((project) => <ProjectRow key={project.id} project={project} />)}</div>
              </Queue>

              <Queue title="Follow-ups due" count={data.followUps.length} empty="Nothing overdue. The studio is current.">
                <div>{data.followUps.map((project) => <ProjectRow key={project.id} project={project} />)}</div>
              </Queue>

              <Queue title="Open tasks" count={data.tasks.length} empty="No open tasks.">
                <ul>
                  {data.tasks.map((task) => (
                    <li key={task.id} className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0">
                      <button
                        type="button"
                        onClick={() => completeTask(task.id)}
                        aria-label={`Complete ${task.title}`}
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-[12.5px] leading-snug">{task.title}</p>
                        <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                          {task.project_code ? `${task.project_code} · ` : ""}
                          {task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </Queue>

              <Queue title="Automation failures" count={data.failures.length} empty="No failed automations.">
                <ul>
                  {data.failures.map((log) => (
                    <li key={log.id} className="border-b border-border px-4 py-3 last:border-b-0">
                      <p className="text-[12px] leading-snug">{log.event.replace(/_/g, " ")}</p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        {log.message || "No detail recorded"} · {log.project_code || "no project"}
                      </p>
                      <Link
                        to="/studio/automations"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] underline decoration-border underline-offset-4"
                      >
                        Review
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Queue>
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}