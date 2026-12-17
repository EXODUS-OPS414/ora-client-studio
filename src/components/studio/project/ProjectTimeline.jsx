// One chronological communication timeline for the project. A delivery is shown against the
// message that produced it, never as a second copy of that message; private notes and
// client-visible content are labelled apart.
import { useState } from "react";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/format";
import { markMessageHandled, retryNotification } from "@/lib/workflow-fns";
import { describeError } from "@/lib/useCommand";
import { Button, Empty, ErrorNotice, Panel } from "@/components/workflow/ui";
import { filterTimeline } from "@/lib/communication-timeline";
import { TimelineFilters } from "@/components/studio/project/TimelineFilters";
import { useProject } from "@/components/studio/project/context";

const VISIBILITY = {
  client: { label: "Client-visible", className: "border-foreground/30 text-foreground" },
  private: { label: "Private", className: "border-dashed border-border text-muted-foreground" },
};

export function ProjectTimeline() {
  const { view } = useProject();
  const items = view.timeline ?? [];
  const [active, setActive] = useState([]);
  const shown = filterTimeline(items, active);
  return (
    <Panel
      title={`Communication timeline (${active.length ? `${shown.length} of ${items.length}` : items.length})`}
      id="notifications"
    >
      {items.length ? <TimelineFilters items={items} active={active} onChange={setActive} /> : null}
      {shown.length ? (
        <ol className="divide-y divide-border">
          {shown.map((item) => (
            <TimelineItem key={item.id} item={item} />
          ))}
        </ol>
      ) : items.length ? (
        <Empty>No entries match these filters. Choose Show all to see everything.</Empty>
      ) : (
        <Empty>No communication recorded for this project yet.</Empty>
      )}
      <p className="border-t border-border px-4 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
        Resending an email sends the same stored message again. It never repeats the action that triggered it.
      </p>
    </Panel>
  );
}

function TimelineItem({ item }) {
  const { reload } = useProject();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const badge = VISIBILITY[item.visibility] ?? VISIBILITY.private;

  const retry = async (delivery) => {
    if (busy) return;
    setBusy(delivery.id);
    setError(null);
    try {
      const result = await retryNotification({ data: { id: delivery.id, attempts: delivery.attempts } });
      if (result.ok) toast.success(result.already ? "Already sent." : "Sent.");
      else setError({ message: result.message || "Still failing. The message is kept; try again later.", id: delivery.id });
      await reload();
    } catch (err) {
      setError({ ...describeError(err), id: delivery.id });
    } finally {
      setBusy("");
    }
  };

  const toggleHandled = async () => {
    setBusy(item.message_id);
    try {
      await markMessageHandled({ data: { id: item.message_id, status: item.handled ? "new" : "handled" } });
      await reload();
    } catch (err) {
      toast.error(describeError(err).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <li id={item.id} className="scroll-mt-24 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] uppercase tracking-[0.16em]">{item.label}</p>
        <span className={`border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] ${badge.className}`}>{badge.label}</span>
      </div>
      <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed">{item.body}</p>
      <p className="mt-1 text-[10.5px] text-muted-foreground">
        {formatDateTime(item.at)}
        {item.actor ? ` · ${item.actor}` : ""}
        {item.source ? ` · ${item.source}` : ""}
        {item.handled ? " · handled" : ""}
      </p>

      {(item.deliveries ?? []).map((delivery) => (
        <div key={delivery.id} id={`delivery-${delivery.id}`} className="mt-2 scroll-mt-24 border-l-2 border-border pl-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              Email to {delivery.recipient || "no recipient"} · {delivery.status}
              {delivery.attempts ? ` · ${delivery.attempts} attempt${delivery.attempts === 1 ? "" : "s"}` : ""}
              {delivery.last_attempt_at ? ` · ${formatDateTime(delivery.last_attempt_at)}` : ""}
            </p>
            {delivery.retryable ? (
              <Button variant="secondary" className="min-h-[32px]" pending={busy === delivery.id} onClick={() => retry(delivery)}>
                Resend
              </Button>
            ) : null}
          </div>
          {delivery.last_error ? <p className="mt-1 text-[11px] text-destructive">{delivery.last_error}</p> : null}
          {error?.id === delivery.id ? <ErrorNotice error={error} onRetry={() => retry(delivery)} className="mt-2" /> : null}
        </div>
      ))}

      {item.message_id ? (
        <div className="mt-2">
          <Button variant="secondary" className="min-h-[32px]" pending={busy === item.message_id} onClick={toggleHandled}>
            {item.handled ? "Reopen" : "Mark handled"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}