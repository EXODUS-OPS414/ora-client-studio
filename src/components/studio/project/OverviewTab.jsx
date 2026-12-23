import { useState } from "react";
import { PURPOSE_LABEL, STATUS_LABEL } from "@/lib/intakeOptions";
import { DECORATION_LABEL, FULFILMENT_LABEL } from "@/features/intake/content";
import { formatDate, formatDateTime, isOverdue, relativeDays } from "@/lib/format";
import { ProjectTasks } from "@/components/studio/ProjectTasks";
import { Empty, KeyValue, Panel } from "@/components/workflow/ui";
import { CommandAction, useProject } from "@/components/studio/project/context";
import { QualificationPanel } from "@/components/studio/project/QualificationPanel";
import { CalendarPanel } from "@/components/studio/project/CalendarPanel";

const STATE_ACTIONS = ["review_inquiry", "start_creative", "resume_project", "hold_project", "cancel_project"];

export function OverviewTab() {
  const { view } = useProject();
  const { project } = view;
  const due = project.next_action_due;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        <QualificationPanel />
        {project.status === "on_hold" ? (
          <Panel title="On hold" id="hold">
            <dl className="grid gap-x-6 px-4 py-2 sm:grid-cols-2">
              <KeyValue label="Reason">{project.hold_reason}</KeyValue>
              <KeyValue label="What resolves it">{project.hold_resolution}</KeyValue>
              <KeyValue label="Held since">{formatDateTime(project.hold_since)}</KeyValue>
              <KeyValue label="Resumes to">{STATUS_LABEL[project.hold_previous_status] ?? "Scope review"}</KeyValue>
            </dl>
          </Panel>
        ) : null}
        {project.status === "cancelled" ? (
          <Panel title="Cancelled">
            <p className="px-4 py-3 text-[13px]">{project.cancel_reason || "No reason recorded."}</p>
          </Panel>
        ) : null}

        <Panel title="Next action" id="next-action">
          <div className="space-y-3 px-4 py-4">
            {project.next_action ? (
              <p className="text-[14px] leading-relaxed">
                {project.next_action}
                {due ? (
                  <span className={`ml-2 text-[11.5px] ${isOverdue(due) ? "text-destructive" : "text-muted-foreground"}`}>
                    {isOverdue(due) ? "Overdue · " : ""}
                    {formatDate(due)} ({relativeDays(due)})
                  </span>
                ) : null}
              </p>
            ) : (
              <p className="text-[12.5px] text-muted-foreground">No next action set.</p>
            )}
            <p className="text-[11.5px] text-muted-foreground">Owner: {project.owner_email || "unassigned"} · Priority: {project.priority || "normal"}</p>
            <CommandAction command="set_next_action" label="Change next action, owner or notes" />
          </div>
        </Panel>

        <Panel title="Actions" id="actions">
          <div className="space-y-3 px-4 py-4">
            {STATE_ACTIONS.filter((c) => view.allowed.includes(c)).length === 0 ? (
              <p className="text-[12px] text-muted-foreground">
                {project.status === "completed" || project.status === "cancelled"
                  ? "This project is closed."
                  : "Status changes for this stage are on the tab that owns them (Quotes, Approvals or Production)."}
              </p>
            ) : null}
            {STATE_ACTIONS.map((command) => (
              <CommandAction key={command} command={command} variant={["review_inquiry", "record_payment", "start_creative", "resume_project"].includes(command) ? "primary" : "secondary"} />
            ))}
          </div>
        </Panel>

        <Panel title="Client and brief">
          <dl className="grid gap-x-6 px-4 py-2 sm:grid-cols-2">
            <KeyValue label="Client">{project.client_name}</KeyValue>
            <KeyValue label="Organization">{project.organization_name}</KeyValue>
            <KeyValue label="Email">{project.client_email ? <a className="underline underline-offset-4" href={`mailto:${project.client_email}`}>{project.client_email}</a> : null}</KeyValue>
            <KeyValue label="Phone">{project.client_phone ? <a className="underline underline-offset-4" href={`tel:${project.client_phone}`}>{project.client_phone}</a> : null}</KeyValue>
            <KeyValue label="Purpose">{PURPOSE_LABEL[project.purpose] ?? project.purpose}</KeyValue>
            <KeyValue label="Requested date">{project.target_date ? `${formatDate(project.target_date)}${project.date_flexibility ? ` (${project.date_flexibility})` : ""}` : "Flexible"}</KeyValue>
            <KeyValue label="Quantity">{project.quantity_exact ? `${project.quantity_exact} piece${project.quantity_exact === 1 ? "" : "s"}` : project.quantity_range}</KeyValue>
            <KeyValue label="Ordering as">{project.order_type === "organization" ? "Organization or business" : project.order_type === "individual" ? "Individual" : null}</KeyValue>
            <KeyValue label="Decoration">{(project.decoration_methods ?? []).map((m) => DECORATION_LABEL[m] ?? m).join(", ")}</KeyValue>
            <KeyValue label="Delivery">{FULFILMENT_LABEL[project.fulfilment_method]}</KeyValue>
            <KeyValue label="Budget">{project.budget_range}</KeyValue>
            <KeyValue label="Submitted">{formatDateTime(project.submitted_at || project.created_date)}</KeyValue>
            <KeyValue label="Review outcome">{project.review_outcome}</KeyValue>
          </dl>
          {project.client_summary ? (
            <div className="border-t border-border px-4 py-4">
              <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">Structured brief</p>
              <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed">{project.client_summary}</p>
            </div>
          ) : null}
          {project.description ? (
            <div className="border-t border-border px-4 py-4">
              <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">Client's description</p>
              <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed">{project.description}</p>
            </div>
          ) : null}
          {view.items.length ? (
            <div className="border-t border-border px-4 py-4">
              <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">Requested garments</p>
              <ul className="mt-2 space-y-1 text-[13px]">
                {view.items.map((item) => (
                  <li key={item.id}>
                    {item.garment_category}
                    {item.quantity ? <span className="text-muted-foreground"> · {item.quantity}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Panel>
      </div>

      <div className="space-y-5">
        <ClientAccount />
        <CalendarPanel />
        <ProjectTasks project={project} tasks={view.tasks} />
        {project.internal_notes ? (
          <Panel title="Internal notes">
            <p className="whitespace-pre-line px-4 py-3 text-[12.5px] leading-relaxed">{project.internal_notes}</p>
          </Panel>
        ) : null}
        <RecentActivity />
      </div>
    </div>
  );
}

const VIA = { signed_in_email: "Automatically linked by email. Verify with the client and record how you confirmed the address.", signed_in_submission: "submitted while signed in", claim_link: "opened the emailed link", studio_attestation: "confirmed by the studio" };

// Whether the client's email is proven theirs. Until it is, the project is in nobody's portal and
// client emails carry a single-use link that confirms it.
function ClientAccount() {
  const { view } = useProject();
  const link = view.client_link ?? {};
  return (
    <Panel title="Client account" id="client-account">
      <div className="space-y-3 px-4 py-4">
        {link.status === "confirmed" ? (
          <p className="text-[12.5px]">
            Linked to {link.email}
            <span className="block text-[11px] text-muted-foreground">
              {VIA[link.via] ?? "confirmed"}
              {link.confirmed_at ? ` · ${formatDateTime(link.confirmed_at)}` : ""}
            </span>
          </p>
        ) : (
          <p className="text-[12.5px]">
            {link.email ? `Not linked yet: ${link.email} hasn't been confirmed as the client's address.` : "No email on file: the client can't use the portal yet."}
            <span className="block text-[11px] text-muted-foreground">The project is hidden from every portal until the address is confirmed. Emails to the client carry a one-time link that confirms it.</span>
          </p>
        )}
        <CommandAction command="send_portal_invite" label={link.status === "confirmed" ? "Send a link to the project" : "Send a confirmation link"} />
        {(link.status !== "confirmed" || link.via === "signed_in_email") && link.email ? <CommandAction command="confirm_client_email" label="I've confirmed it with the client" /> : null}
      </div>
    </Panel>
  );
}

function RecentActivity() {
  const { view } = useProject();
  return (
    <Panel title="Recent activity">
      {view.events.length ? <EventList events={view.events.slice(0, 6)} /> : <Empty>No activity yet.</Empty>}
    </Panel>
  );
}

export function EventList({ events }) {
  return (
    <ol className="divide-y divide-border">
      {events.map((event) => (
        <li key={event.id} className="px-4 py-3">
          <p className="text-[12.5px] leading-snug">{event.summary}</p>
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            {formatDateTime(event.occurred_at)} · {event.actor_role === "client" ? `Client (${event.actor_name || "client"})` : event.actor_name || "Studio"}
            {event.from_status && event.to_status && event.from_status !== event.to_status ? ` · ${STATUS_LABEL[event.from_status] ?? event.from_status} → ${STATUS_LABEL[event.to_status] ?? event.to_status}` : ""}
            {event.visible_to_client ? " · visible to client" : " · internal"}
          </p>
        </li>
      ))}
    </ol>
  );
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "client", label: "Visible to client" },
  { key: "internal", label: "Internal" },
  { key: "status", label: "Status changes" },
];

export function ActivityTab() {
  const { view } = useProject();
  const [filter, setFilter] = useState("all");
  const events = view.events.filter((e) =>
    filter === "client" ? e.visible_to_client : filter === "internal" ? !e.visible_to_client : filter === "status" ? e.from_status && e.to_status && e.from_status !== e.to_status : true,
  );
  return (
    <Panel
      title={`Project history (${view.events.length})`}
      action={
        <div role="group" aria-label="Filter history" className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`min-h-[32px] border px-2 text-[11px] ${filter === f.key ? "border-foreground bg-foreground text-primary-foreground" : "border-border"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      }
    >
      {events.length ? <EventList events={events} /> : <Empty>No matching activity.</Empty>}
      <p className="border-t border-border px-4 py-2 text-[10.5px] text-muted-foreground">
        Every change made through the studio's actions is recorded here with who made it and when.
      </p>
    </Panel>
  );
}