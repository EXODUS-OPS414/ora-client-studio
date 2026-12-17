import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowUpRight, Check, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { studioUpdateTask } from "@/lib/server-fns";
import { getWorkload } from "@/lib/workflow-fns";
import { base44 } from "@/api/base44Client";
import { QUEUES } from "@/lib/workflow-model";
import { describeError } from "@/lib/useCommand";
import { formatDate, formatDateTime, isOverdue, relativeDays } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button, ErrorNotice } from "@/components/workflow/ui";

// Every count here and the queue page behind it come from the same server computation
// (computeWorkload), so a number and its list always agree.
const KPI_ORDER = [
  "new",
  "follow_up",
  "scope",
  "quotes_out",
  "payments_due",
  "artwork",
  "approvals",
  "consultation",
  "in_production",
  "late",
  "issues",
  "blocked",
  "messages",
  "failed",
];
const PREVIEWS = ["follow_up", "new", "payments_due", "late", "issues", "approvals", "blocked", "failed", "consultation", "consultations_upcoming", "replies"];
const URGENT = ["follow_up", "failed", "blocked", "late", "issues"];
const TASK_LIMIT = 8;

export const Route = createFileRoute("/_authed/studio/")({
  head: () => ({ meta: [{ title: "Command centre — ORA Collective Studios" }] }),
  loader: async () => {
    const [workload, tasks] = await Promise.all([
      getWorkload({ data: {} }),
      // One more than is shown, so the header can say there are more rather than imply a total.
      base44.entities.StudioTask.filter({ status: "open" }, { sort: "due_date", limit: TASK_LIMIT + 1 })
        .then((page) => (Array.isArray(page) ? page : (page.items ?? [])))
        .catch(() => []),
    ]);
    return { ...workload, tasks };
  },
  staleTime: 0,
  component: StudioOverviewPage,
  errorComponent: CommandCentreError,
  pendingComponent: CommandCentreLoading,
});

function CommandCentreLoading() {
  const { user } = Route.useRouteContext();
  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8" aria-busy="true">
        <p className="sr-only">Loading the command centre…</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, key) => (
            <div key={key} className="h-[104px] animate-pulse border border-border bg-card" />
          ))}
        </div>
      </div>
    </StudioShell>
  );
}

function CommandCentreError({ error }) {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[720px] px-5 py-12">
        <ErrorNotice error={describeError(error)} onRetry={() => router.invalidate()} />
        <Button variant="secondary" className="mt-4" onClick={() => router.invalidate()}>
          Try again
        </Button>
      </div>
    </StudioShell>
  );
}

function Kpi({ queue, value }) {
  const def = QUEUES[queue];
  const urgent = value > 0 && URGENT.includes(queue);
  return (
    <Link
      to="/studio/queues/$queue"
      params={{ queue }}
      className="group block border border-border bg-card p-4 transition-colors hover:border-foreground focus-visible:border-foreground"
      aria-label={`${def.label}: ${value}. Open the queue.`}
    >
      <p className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
        {def.label}
        <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
      </p>
      <p className={`mt-2 font-display text-[34px] leading-none ${urgent ? "text-destructive" : ""}`}>{value}</p>
      <p className="mt-1.5 text-[11px] text-muted-foreground">{def.hint}</p>
    </Link>
  );
}

function Preview({ queue, items, count }) {
  const def = QUEUES[queue];
  const from = "/studio";
  return (
    <section className="border border-border bg-card" aria-label={def.label}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">{def.label}</h2>
        <Link to="/studio/queues/$queue" params={{ queue }} className="text-[11px] underline-offset-4 hover:underline">
          {count > items.length ? `All ${count}` : `Open queue (${count})`}
        </Link>
      </header>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="border-b border-border last:border-b-0">
              {item.project_code && item.title ? (
                <Link
                  to="/studio/projects/$code"
                  params={{ code: item.project_code }}
                  search={{ tab: def.tab === "overview" ? undefined : def.tab, from }}
                  hash={item.anchor}
                  className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-background"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {item.project_code} · {item.client_name}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px]">{item.reason}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={item.status} />
                    <p className={`mt-1 text-[10.5px] ${queue === "follow_up" && isOverdue(item.next_action_due) ? "text-destructive" : "text-muted-foreground"}`}>
                      {queue === "follow_up" ? relativeDays(item.next_action_due) : formatDateTime(item.at)}
                    </p>
                  </div>
                </Link>
              ) : (
                <Link to="/studio/queues/$queue" params={{ queue }} className="block px-4 py-3 hover:bg-background">
                  <p className="text-[12.5px]">{item.from || item.project_code || "Notification"}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] text-muted-foreground">{item.reason}</p>
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-[12px] text-muted-foreground">{def.empty}</p>
      )}
    </section>
  );
}

export function StudioOverviewPage() {
  const { user } = Route.useRouteContext();
  const data = Route.useLoaderData();
  const router = useRouter();

  const completeTask = async (task) => {
    try {
      await studioUpdateTask({ data: { id: task.id, status: "done" } });
      toast.success("Task completed.");
      await router.invalidate();
    } catch (err) {
      toast.error(describeError(err).message);
    }
  };

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Command centre</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">What needs attention today.</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => router.invalidate()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </Button>
            <Link to="/studio/inquiries" className="inline-flex min-h-[44px] items-center gap-2 bg-foreground px-4 text-[12px] text-primary-foreground">
              All projects
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {KPI_ORDER.map((queue) => (
            <Kpi key={queue} queue={queue} value={data.counts[queue] ?? 0} />
          ))}
        </div>
        <p className="mt-2 text-[10.5px] text-muted-foreground">Updated {formatDateTime(data.generated_at)}. Every number opens its queue.</p>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {PREVIEWS.map((queue) => (
            <Preview key={queue} queue={queue} items={data.previews[queue] ?? []} count={data.counts[queue] ?? 0} />
          ))}
          <section className="border border-border bg-card" aria-label="Open tasks">
            <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <h2 className="text-[11px] uppercase tracking-[0.18em]">Open tasks</h2>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {data.tasks.length > TASK_LIMIT ? `Showing ${TASK_LIMIT} soonest due` : data.tasks.length}
              </span>
            </header>
            {data.tasks.length ? (
              <ul>
                {data.tasks.slice(0, TASK_LIMIT).map((task) => (
                  <li key={task.id} className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0">
                    <button
                      type="button"
                      onClick={() => completeTask(task)}
                      aria-label={`Complete ${task.title}`}
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <div className="min-w-0">
                      {task.project_code ? (
                        <Link to="/studio/projects/$code" params={{ code: task.project_code }} search={{ from: "/studio" }} className="text-[12.5px] leading-snug underline-offset-4 hover:underline">
                          {task.title}
                        </Link>
                      ) : (
                        <p className="text-[12.5px] leading-snug">{task.title}</p>
                      )}
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                        {task.project_code ? `${task.project_code} · ` : ""}
                        {task.due_date ? `Due ${formatDate(task.due_date)}` : "No due date"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-4 text-[12px] text-muted-foreground">No open tasks.</p>
            )}
          </section>
        </div>
      </div>
    </StudioShell>
  );
}