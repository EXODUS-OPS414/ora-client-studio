// Production and fulfilment for one project: dates and delivery method, supplier and decorator
// orders, quality inspection, packing, shipment or pickup, delivery, issues, archive and reorder.
// Release (ship, pickup, complete) is refused by the server until QC has passed and the balance
// is settled or credit terms were approved; this screen says why before anyone tries.
import { Link } from "@tanstack/react-router";
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { PRODUCTION_SEQUENCE, nextProductionStatus } from "@/lib/workflow-model";
import { formatMoney } from "@/lib/finance-model";
import { formatDate, formatDateTime } from "@/lib/format";
import { Empty, KeyValue, Panel } from "@/components/workflow/ui";
import { ReorderButton } from "@/components/workflow/ReorderButton";
import { CommandAction, useProject } from "@/components/studio/project/context";

const METHOD_LABEL = { shipping: "Ship to the client", pickup: "Local pickup", undecided: "Not decided yet" };
const ORDER_STATUS = { planned: "Planned", ordered: "Ordered", in_progress: "In progress", received: "Received", issue: "Issue", cancelled: "Cancelled" };
const FULFIL_STATUS = { packed: "Packed", shipped: "Shipped", ready_for_pickup: "Ready for pickup", delivered: "Delivered" };

export function ProductionTab() {
  const { view } = useProject();
  const { project, finance: f } = view;
  const index = PRODUCTION_SEQUENCE.indexOf(project.status);
  const next = nextProductionStatus(project.status);
  const fulfil = view.fulfillment;
  const openIssues = (view.issues ?? []).filter((i) => i.status === "open");
  const blockers = [];
  if (["quality_inspection", "delivery"].includes(project.status)) {
    if (project.qc_status !== "passed") blockers.push("quality inspection not passed");
    if (f && !f.release_allowed) blockers.push(`balance of ${formatMoney(f.balance_due)} unpaid`);
    if (!["shipping", "pickup"].includes(project.fulfilment_method)) blockers.push("delivery method not chosen");
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <Panel title="Production stages" id="stages">
          <ol className="grid gap-2 px-4 py-4 sm:grid-cols-5" aria-label="Production stages">
            {PRODUCTION_SEQUENCE.map((status, i) => (
              <li key={status} className="flex flex-col gap-2" aria-current={i === index ? "step" : undefined}>
                <span className={`h-0.5 w-full ${index >= 0 && i <= index ? "bg-foreground" : "bg-border"}`} aria-hidden="true" />
                <span className={`text-[11px] ${i === index ? "text-foreground" : "text-muted-foreground"}`}>{STATUS_LABEL[status]}</span>
              </li>
            ))}
          </ol>
          <div className="space-y-3 border-t border-border px-4 py-4">
            {blockers.length ? <p className="text-[12px] text-destructive">Not ready for release: {blockers.join("; ")}.</p> : null}
            {next && next !== "completed" ? (
              <CommandAction command="advance_production" variant="primary" />
            ) : index < 0 ? (
              <p className="text-[12px] text-muted-foreground">Production starts once it is authorized on the Approvals tab (accepted quote, deposit and approved artwork).</p>
            ) : project.status === "completed" ? (
              <p className="text-[12px] text-muted-foreground">This project is complete.</p>
            ) : (
              <p className="text-[12px] text-muted-foreground">Record the shipment or pickup below; recording the delivery completes the project.</p>
            )}
            <Link to="/studio/production/$code" params={{ code: project.project_code }} search={{ from: "project" }} className="inline-flex min-h-[44px] items-center border border-border px-4 text-[12.5px] hover:border-foreground">
              Open the production tracker (items, stages, team)
            </Link>
          </div>
        </Panel>

        <Panel title="Quality inspection" id="qc">
          {(view.qc_checks ?? []).length ? (
            <ul className="divide-y divide-border">
              {view.qc_checks.map((check) => (
                <li key={check.id} className="space-y-1 px-4 py-3">
                  <p className={`text-[13px] ${check.result === "failed" ? "text-destructive" : ""}`}>
                    Inspection {check.attempt}: {check.result === "passed" ? "passed" : "failed"} · {formatDateTime(check.inspected_at)} · {check.inspected_by}
                  </p>
                  {check.notes ? <p className="text-[11.5px] text-muted-foreground">{check.notes}</p> : null}
                  <ul className="text-[11px] text-muted-foreground">
                    {(check.checklist ?? []).map((item) => (
                      <li key={item.key}>
                        {item.ok ? "✓" : "✗"} {item.label}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{project.status === "quality_inspection" ? "Inspect the order before it is released." : "Inspection happens after production."}</Empty>
          )}
          <div className="border-t border-border px-4 py-4">
            <CommandAction command="record_qc" variant="primary" />
          </div>
        </Panel>

        <Panel title="Fulfilment" id="delivery">
          <dl className="grid gap-x-6 px-4 py-2 sm:grid-cols-2">
            <KeyValue label="Method">{METHOD_LABEL[project.fulfilment_method] ?? "Not decided yet"}</KeyValue>
            <KeyValue label="Status">{fulfil ? FULFIL_STATUS[fulfil.status] ?? fulfil.status : "Not started"}</KeyValue>
            {fulfil?.carrier ? (
              <KeyValue label="Tracking">
                {fulfil.carrier} {fulfil.tracking_number}
                {fulfil.tracking_url ? (
                  <>
                    {" · "}
                    <a className="underline underline-offset-4" href={fulfil.tracking_url} target="_blank" rel="noreferrer noopener">
                      Track
                    </a>
                  </>
                ) : null}
              </KeyValue>
            ) : null}
            {fulfil?.pickup_start ? (
              <KeyValue label="Pickup">
                {formatDateTime(fulfil.pickup_start)}
                {fulfil.pickup_end ? ` – ${formatDateTime(fulfil.pickup_end)}` : ""} · {fulfil.pickup_location}
              </KeyValue>
            ) : null}
            {fulfil?.delivered_at ? (
              <KeyValue label="Delivered">
                {formatDateTime(fulfil.delivered_at)} · confirmed by {fulfil.confirmed_by === "client" ? "the client" : "the studio"}
                {fulfil.confirmation_note ? ` · ${fulfil.confirmation_note}` : ""}
              </KeyValue>
            ) : null}
            {project.fulfilment_method === "shipping" && project.ship_to?.line1 ? (
              <KeyValue label="Ship to">
                {[project.ship_to.name, project.ship_to.line1, project.ship_to.line2, [project.ship_to.city, project.ship_to.region, project.ship_to.postal_code].filter(Boolean).join(" "), project.ship_to.country].filter(Boolean).join(", ")}
              </KeyValue>
            ) : null}
          </dl>
          <div className="space-y-3 border-t border-border px-4 py-4">
            <CommandAction command="mark_packed" />
            {project.fulfilment_method !== "pickup" ? <CommandAction command="record_shipment" variant="primary" /> : null}
            {project.fulfilment_method !== "shipping" ? <CommandAction command="schedule_pickup" variant="primary" /> : null}
            <CommandAction command="record_delivery" variant="primary" />
          </div>
        </Panel>

        <Panel title={`Supplier and decorator orders (${view.supplier_orders?.length ?? 0})`} id="suppliers">
          {view.supplier_orders?.length ? (
            <ul className="divide-y divide-border">
              {view.supplier_orders.map((order) => {
                const late = order.expected_at && !["received", "cancelled"].includes(order.status) && order.expected_at < new Date().toISOString().slice(0, 10);
                return (
                  <li key={order.id} id={`supplier-${order.id}`} className="space-y-1 px-4 py-3 scroll-mt-24">
                    <p className="text-[13px]">
                      {order.supplier_name} · {order.role} · <span className={order.status === "issue" || late ? "text-destructive" : ""}>{ORDER_STATUS[order.status] ?? order.status}{late ? " (late)" : ""}</span>
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {order.reference ? `Ref ${order.reference} · ` : ""}
                      {order.expected_at ? `Expected ${formatDate(order.expected_at)}` : "No expected date"}
                      {order.received_at ? ` · Received ${formatDate(order.received_at)}` : ""}
                      {Number(order.cost) > 0 ? ` · ${formatMoney(order.cost)}` : ""}
                    </p>
                    {order.notes ? <p className="text-[11.5px] text-muted-foreground">{order.notes}</p> : null}
                    <CommandAction command="save_supplier_order" keySuffix={order.id} label="Update" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No supplier or decorator orders yet.</Empty>
          )}
          <div className="border-t border-border px-4 py-4">
            <CommandAction command="save_supplier_order" keySuffix="new" />
          </div>
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel title="Dates" id="schedule">
          <dl className="grid gap-x-6 px-4 py-2">
            <KeyValue label="Promised delivery">{project.confirmed_delivery ? formatDate(project.confirmed_delivery) : "Not promised yet"}</KeyValue>
            <KeyValue label="Expected ready">{project.expected_ship_date ? formatDate(project.expected_ship_date) : "No estimate yet"}</KeyValue>
            <KeyValue label="Requested delivery">{project.target_date ? formatDate(project.target_date) : "Not given"}</KeyValue>
            {project.delay_count ? <KeyValue label="Delays recorded">{project.delay_count}</KeyValue> : null}
          </dl>
          <div className="space-y-3 border-t border-border px-4 py-4">
            <CommandAction command="set_schedule" />
            <CommandAction command="record_delay" />
          </div>
        </Panel>

        <Panel title={`Issues (${openIssues.length} open)`} id="issues">
          {(view.issues ?? []).length ? (
            <ul className="divide-y divide-border">
              {view.issues.map((issue) => (
                <li key={issue.id} id={`issue-${issue.id}`} className="space-y-1 px-4 py-3 scroll-mt-24">
                  <p className={`text-[13px] ${issue.status === "open" ? "" : "text-muted-foreground"}`}>
                    {issue.category.replace(/_/g, " ")} · {issue.status} · reported by {issue.reported_by_role === "client" ? "the client" : "the studio"}
                  </p>
                  <p className="text-[12px]">{issue.description}</p>
                  {issue.resolution ? <p className="text-[11.5px] text-muted-foreground">Resolved: {issue.resolution}</p> : null}
                  {issue.status === "open" ? <CommandAction command="resolve_issue" keySuffix={issue.id} hidden={{ issue_id: issue.id }} /> : null}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No issues reported.</Empty>
          )}
          <div className="border-t border-border px-4 py-4">
            <CommandAction command="report_issue" />
          </div>
        </Panel>

        <Panel title="After completion" id="archive">
          <div className="space-y-3 px-4 py-4">
            {project.reorder_of_code ? (
              <p className="text-[12px] text-muted-foreground">
                Reorder of{" "}
                <Link to="/studio/projects/$code" params={{ code: project.reorder_of_code }} className="underline underline-offset-4">
                  {project.reorder_of_code}
                </Link>
                .
              </p>
            ) : null}
            {project.status === "completed" ? <ReorderButton projectId={project.id} studio label="Start a reorder" /> : null}
            {project.archived_at ? <p className="text-[12px] text-muted-foreground">Archived {formatDate(project.archived_at)} by {project.archived_by}.</p> : null}
            {project.archived_at ? <CommandAction command="unarchive_project" /> : <CommandAction command="archive_project" />}
            {project.status !== "completed" && !project.archived_at ? <p className="text-[11.5px] text-muted-foreground">Reorder and archive become available once the project is complete or cancelled.</p> : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}