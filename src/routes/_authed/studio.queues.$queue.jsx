import { useMemo, useState } from "react";
import { Link, createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { getWorkload, markMessageHandled, retryNotification } from "@/lib/workflow-fns";
import { QUEUES, QUEUE_KEYS } from "@/lib/workflow-model";
import { describeError } from "@/lib/useCommand";
import { formatDateTime, isOverdue } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Breadcrumbs, Button, Empty, ErrorNotice, Panel } from "@/components/workflow/ui";

const SORTS = [
  { value: "due", label: "Most urgent first" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

export const Route = createFileRoute("/_authed/studio/queues/$queue")({
  validateSearch: (search) => ({
    q: typeof search.q === "string" && search.q.trim() ? search.q.slice(0, 80) : undefined,
    sort: SORTS.some((s) => s.value === search.sort) ? search.sort : undefined,
    owner: typeof search.owner === "string" && search.owner ? search.owner.slice(0, 160) : undefined,
  }),
  loaderDeps: () => ({}),
  loader: ({ params }) => {
    if (!QUEUE_KEYS.includes(params.queue)) return { unknown: true };
    return getWorkload({ data: { queue: params.queue } });
  },
  staleTime: 0,
  head: ({ params }) => ({ meta: [{ title: `${QUEUES[params.queue]?.label ?? "Queue"} — ORA command centre` }] }),
  component: QueuePage,
  errorComponent: QueueError,
});

function QueueError({ error }) {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[720px] px-5 py-12">
        <ErrorNotice error={describeError(error)} onRetry={() => router.invalidate()} />
      </div>
    </StudioShell>
  );
}

const sortItems = (items, sort) => {
  const at = (i) => String(i.at ?? "");
  if (sort === "newest") return [...items].sort((a, b) => at(b).localeCompare(at(a)));
  if (sort === "oldest") return [...items].sort((a, b) => at(a).localeCompare(at(b)));
  return [...items].sort((a, b) => {
    const da = a.next_action_due || a.at || "";
    const db = b.next_action_due || b.at || "";
    return String(da).localeCompare(String(db));
  });
};

export function QueuePage() {
  const { user } = Route.useRouteContext();
  const data = Route.useLoaderData();
  const { queue } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const here = useRouterState({ select: (s) => s.location.href });
  const def = QUEUES[queue];
  const [term, setTerm] = useState(search.q ?? "");

  const items = useMemo(() => {
    if (!data?.items) return [];
    const q = (search.q ?? "").toLowerCase();
    const filtered = data.items.filter((item) => {
      if (search.owner && item.owner_email !== search.owner) return false;
      if (!q) return true;
      return [item.project_code, item.title, item.client_name, item.organization_name, item.reason, item.from].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });
    return sortItems(filtered, search.sort ?? "due");
  }, [data, search.q, search.owner, search.sort]);

  if (!def || data?.unknown) {
    return (
      <StudioShell user={user}>
        <div className="mx-auto max-w-[720px] px-5 py-16">
          <h1 className="font-display text-[28px]">That queue does not exist.</h1>
          <Link to="/studio" className="mt-6 inline-flex min-h-[44px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground">
            Back to the command centre
          </Link>
        </div>
      </StudioShell>
    );
  }

  const owners = [...new Set((data.items ?? []).map((i) => i.owner_email).filter(Boolean))];
  const setSearch = (patch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-6 lg:px-8">
        <Breadcrumbs items={[{ label: "Command centre", to: "/studio" }, { label: def.label }]} />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <Link to="/studio" className="inline-flex min-h-[40px] items-center gap-2 text-[12px] text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Command centre
            </Link>
            <h1 className="mt-1 font-display text-[clamp(1.7rem,3vw,2.4rem)] leading-tight">
              {def.label} <span className="text-muted-foreground">({data.items.length})</span>
            </h1>
            <p className="mt-1 text-[12px] text-muted-foreground">{def.hint}</p>
          </div>
          <Button variant="secondary" onClick={() => router.invalidate()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
          </Button>
        </div>

        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch({ q: term.trim() || undefined });
          }}
        >
          <label className="text-[12px]">
            Search
            <input
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onBlur={() => setSearch({ q: term.trim() || undefined })}
              placeholder="Reference, client, title"
              className="mt-1 block min-h-[44px] w-[240px] border border-border bg-card px-3 text-[13px]"
            />
          </label>
          <label className="text-[12px]">
            Order
            <select value={search.sort ?? "due"} onChange={(e) => setSearch({ sort: e.target.value === "due" ? undefined : e.target.value })} className="mt-1 block min-h-[44px] border border-border bg-card px-3 text-[13px]">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {owners.length > 1 ? (
            <label className="text-[12px]">
              Owner
              <select value={search.owner ?? ""} onChange={(e) => setSearch({ owner: e.target.value || undefined })} className="mt-1 block min-h-[44px] border border-border bg-card px-3 text-[13px]">
                <option value="">Everyone</option>
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {search.q || search.owner || search.sort ? (
            <Button variant="quiet" onClick={() => { setTerm(""); navigate({ search: {}, replace: true }); }}>
              Clear filters
            </Button>
          ) : null}
        </form>

        <Panel className="mt-5">
          {items.length ? (
            <ul className="divide-y divide-border" aria-label={def.label}>
              {items.map((item) => (
                <QueueRow key={`${item.id}`} item={item} queue={queue} from={here} />
              ))}
            </ul>
          ) : (
            <Empty>{data.items.length ? "Nothing matches these filters." : def.empty}</Empty>
          )}
        </Panel>
        <p className="mt-3 text-[10.5px] text-muted-foreground">Updated {formatDateTime(data.generated_at)}.</p>
      </div>
    </StudioShell>
  );
}

function QueueRow({ item, queue, from }) {
  const def = QUEUES[queue];
  const router = useRouter();
  const navigate = Route.useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const hasProject = !!item.project_code && !!item.title;
  const due = item.next_action_due;

  const act = async (fn, success) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await fn();
      if (result?.ok === false) setError({ message: result.message || "Did not go through.", retryable: true });
      else toast.success(success);
      await router.invalidate();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li
      className={`px-4 py-3 ${hasProject ? "cursor-pointer transition-colors hover:bg-background/60" : ""}`}
      onClick={(event) => {
        // The whole row opens the project; its links and buttons keep their own behaviour.
        if (!hasProject || event.target.closest?.("a,button")) return;
        navigate({
          to: "/studio/projects/$code",
          params: { code: item.project_code },
          search: { tab: def.tab === "overview" ? undefined : def.tab, from },
          hash: item.anchor,
        });
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {hasProject ? (
            <Link
              to="/studio/projects/$code"
              params={{ code: item.project_code }}
              search={{ tab: def.tab === "overview" ? undefined : def.tab, from }}
              hash={item.anchor}
              className="text-[13px] font-medium underline-offset-4 hover:underline"
            >
              {item.project_code} · {item.title}
            </Link>
          ) : (
            <p className="text-[13px] font-medium">{item.from || item.project_code || "Website message"}</p>
          )}
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            {item.client_name}
            {item.organization_name ? ` · ${item.organization_name}` : ""}
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed">{item.reason}</p>
          {item.resolution ? <p className="mt-0.5 text-[12px]">Resolves when: {item.resolution}</p> : null}
          {queue === "messages" && !hasProject && item.from ? (
            <a href={`mailto:${item.from.replace(/^.*<|>$/g, "")}`} className="mt-1 inline-block text-[12px] underline underline-offset-4">
              Reply by email
            </a>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 text-right">
          {item.status ? <StatusBadge status={item.status} /> : null}
          <p className={`text-[10.5px] ${item.overdue || (due && isOverdue(due) && queue === "follow_up") ? "text-destructive" : "text-muted-foreground"}`}>
            {queue === "follow_up" ? `Due ${formatDateTime(due)}` : formatDateTime(item.at)}
          </p>
          {queue === "failed" && item.delivery?.retryable ? (
            <Button variant="secondary" className="min-h-[36px]" pending={busy} onClick={() => act(() => retryNotification({ data: { id: item.delivery.id, attempts: item.delivery.attempts } }), "Sent.")}>
              Resend
            </Button>
          ) : null}
          {queue === "messages" ? (
            <Button variant="secondary" className="min-h-[36px]" pending={busy} onClick={() => act(() => markMessageHandled({ data: { id: item.message_id, status: "handled" } }), "Marked handled.")}>
              Mark handled
            </Button>
          ) : null}
        </div>
      </div>
      {error ? <ErrorNotice error={error} className="mt-2" /> : null}
    </li>
  );
}