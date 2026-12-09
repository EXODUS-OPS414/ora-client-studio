import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { retryNotification } from "@/lib/workflow-fns";
import { formatDateTime } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";

export const Route = createFileRoute("/_authed/studio/automations")({
  head: () => ({ meta: [{ title: "Automations — ORA command centre" }] }),
  component: StudioAutomationsPage,
});

function StudioAutomationsPage() {
  const { user } = Route.useRouteContext();
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState("failed");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [deliveries, setDeliveries] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    const query = filter === "all" ? {} : { status: filter };
    const [page, sent] = await Promise.all([
      base44.entities.AutomationLog.filter(query, { sort: "-created_date", limit: 100 }),
      // The stored messages behind the email rows: a retry resends exactly what failed.
      base44.entities.NotificationDelivery.filter({}, { sort: "-created_date", limit: 300 }),
    ]);
    const list = (value) => (Array.isArray(value) ? value : (value?.items ?? []));
    setLogs(list(page));
    setDeliveries(list(sent));
    setLoading(false);
  }, [filter]);

  // The delivery a log row describes: same project, same kind of email, same recipient, recorded
  // at the same moment (the log and the delivery are written together by one send).
  const deliveryFor = (log) => {
    const at = new Date(log.created_date).getTime();
    return deliveries
      .filter(
        (d) =>
          (d.kind === log.event || `${d.kind}_email` === log.event) &&
          (d.project_id || "") === (log.project_id || "") &&
          String(d.recipient || "").toLowerCase() === String(log.recipient || "").toLowerCase() &&
          Math.abs(new Date(d.created_date).getTime() - at) < 120_000,
      )
      .sort((a, b) => Math.abs(new Date(a.created_date).getTime() - at) - Math.abs(new Date(b.created_date).getTime() - at))[0];
  };

  useEffect(() => {
    load();
  }, [load]);

  const retry = async (delivery) => {
    setBusyId(delivery.id);
    try {
      const result = await retryNotification({ data: { id: delivery.id, attempts: delivery.attempts ?? 0 } });
      if (result.already) toast.success("Already delivered — nothing was sent twice");
      else if (result.ok) toast.success("Delivered to the email provider");
      else toast.error(result.message || "Delivery failed again — check the provider settings");
      await load();
    } catch (error) {
      toast.error(error?.message || "Retry failed");
    } finally {
      setBusyId("");
    }
  };

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1000px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Automations</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              Delivery log.
            </h1>
            <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
              Every automated notification is recorded. Retry resends the exact message that failed, once; other
              failures link to the project to resolve them there.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter automations"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="min-h-[40px] border border-border bg-card px-3 text-[12px]"
            >
              <option value="failed">Failed</option>
              <option value="success">Delivered</option>
              <option value="all">All</option>
            </select>
            <button
              type="button"
              onClick={load}
              className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-5 border border-border bg-card">
          {loading ? (
            <p className="px-4 py-6 text-[12.5px] text-muted-foreground">Loading…</p>
          ) : logs.length === 0 ? (
            <p className="px-4 py-6 text-[12.5px] text-muted-foreground">Nothing in this view.</p>
          ) : (
            <ul className="divide-y divide-border">
              {logs.map((log) => (
                <li key={log.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-medium">{log.event.replace(/_/g, " ")}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                      {log.message || "No detail recorded"} · {log.recipient || "no recipient"} ·{" "}
                      {formatDateTime(log.last_attempt || log.created_date)}
                    </p>
                    {log.project_code ? (
                      <Link
                        to="/studio/projects/$code"
                        params={{ code: log.project_code }}
                        className="mt-1 inline-block text-[11px] underline decoration-border underline-offset-4"
                      >
                        {log.project_code}
                      </Link>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10.5px] uppercase tracking-[0.14em] ${
                        log.status === "failed" ? "text-destructive" : "text-success"
                      }`}
                    >
                      {log.status}
                    </span>
                    {log.status === "failed" ? <LogAction log={log} delivery={deliveryFor(log)} busyId={busyId} onRetry={retry} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </StudioShell>
  );
}

const actionClass =
  "inline-flex min-h-[34px] items-center border border-border px-3 text-[11.5px] transition-colors hover:border-foreground disabled:opacity-60";

/** What a failed row offers: a retry of its own stored message, or the place to resolve it. */
function LogAction({ log, delivery, busyId, onRetry }) {
  if (delivery?.status === "sent") {
    return <span className="text-[11px] text-success">Delivered on retry</span>;
  }
  if (delivery?.payload && delivery.recipient) {
    return (
      <button type="button" onClick={() => onRetry(delivery)} disabled={busyId === delivery.id} className={actionClass}>
        {busyId === delivery.id ? "Retrying…" : "Retry"}
      </button>
    );
  }
  if (log.project_code) {
    return (
      <Link to="/studio/projects/$code" params={{ code: log.project_code }} className={actionClass}>
        Open project
      </Link>
    );
  }
  return null;
}
