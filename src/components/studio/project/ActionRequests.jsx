// What the studio has asked the client to do. A request stays outstanding until someone marks it
// resolved or cancels it: a reply from the client is never treated as either on its own.
import { formatDateTime } from "@/lib/format";
import { Empty, KeyValue, Panel } from "@/components/workflow/ui";
import { CommandAction } from "@/components/studio/project/context";
import { useProject } from "@/components/studio/project/context";

const today = () => new Date().toISOString().slice(0, 10);

export function ActionRequests() {
  const { view } = useProject();
  const requests = view.action_requests ?? [];
  const outstanding = requests.filter((request) => request.status === "outstanding");
  const closed = requests.filter((request) => request.status !== "outstanding");

  return (
    <Panel title={`Client actions (${outstanding.length} outstanding)`} id="client-actions">
      <div className="space-y-4 px-4 py-4">
        {outstanding.length ? (
          outstanding.map((request) => <RequestCard key={request.id} request={request} />)
        ) : (
          <Empty>Nothing outstanding. Request an action above when the client needs to do something.</Empty>
        )}

        {closed.length ? (
          <details className="text-[12px]">
            <summary className="cursor-pointer text-muted-foreground">Closed requests ({closed.length})</summary>
            <ul className="mt-3 space-y-3">
              {closed.map((request) => (
                <li key={request.id} className="border-t border-border pt-3">
                  <p className="whitespace-pre-line">{request.request}</p>
                  <p className="mt-1 text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
                    {request.status === "resolved" ? "Resolved" : "Cancelled"}
                    {request.resolved_at ? ` · ${formatDateTime(request.resolved_at)}` : ""}
                    {request.cancelled_at ? ` · ${formatDateTime(request.cancelled_at)}` : ""}
                  </p>
                  {request.resolution_note ? <p className="mt-1 text-muted-foreground">{request.resolution_note}</p> : null}
                  {request.cancel_reason ? <p className="mt-1 text-muted-foreground">{request.cancel_reason}</p> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}

function RequestCard({ request }) {
  const overdue = request.due_date && request.due_date < today();
  const delivery = request.delivery;
  return (
    <div id={`action-request-${request.id}`} className="scroll-mt-24 border border-border p-3">
      <p className="whitespace-pre-line text-[12.5px] leading-relaxed">{request.request}</p>
      <dl className="mt-2 grid gap-x-4 sm:grid-cols-2">
        {request.due_date ? (
          <KeyValue label="Respond by">
            <span className={overdue ? "text-destructive" : undefined}>
              {request.due_date}
              {overdue ? " · overdue" : ""}
            </span>
          </KeyValue>
        ) : null}
        <KeyValue label="Requested">
          {formatDateTime(request.requested_at || request.created_date)}
          {request.requested_by_name ? ` · ${request.requested_by_name}` : ""}
        </KeyValue>
        <KeyValue label="Email">
          {delivery ? (
            <span className={delivery.status === "sent" ? undefined : "text-destructive"}>
              {delivery.status === "sent" ? "Sent" : "Not sent"} to {delivery.recipient || "no recipient"}
              {delivery.last_error ? ` · ${delivery.last_error}` : ""}
            </span>
          ) : (
            "Not emailed"
          )}
        </KeyValue>
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        <CommandAction command="resolve_client_action" keySuffix={request.id} hidden={{ action_id: request.id }} variant="primary" />
        <CommandAction command="cancel_client_action" keySuffix={request.id} hidden={{ action_id: request.id }} />
      </div>
    </div>
  );
}