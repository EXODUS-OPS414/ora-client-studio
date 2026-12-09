import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/intakeOptions";
import { PRODUCTION_SEQUENCE, nextProductionStatus } from "@/lib/workflow-model";
import { markMessageHandled, retryCalendar, retryNotification } from "@/lib/workflow-fns";
import { describeError } from "@/lib/useCommand";
import { useDraft } from "@/lib/useDraft";
import { TextInput } from "@/components/intake/fields";
import { Button, Empty, ErrorNotice, KeyValue, Panel } from "@/components/workflow/ui";
import { CommandAction, draftKey, useProject } from "@/components/studio/project/context";

/* ---------------- Production ---------------- */

export function ProductionTab() {
  const { view } = useProject();
  const { project } = view;
  const index = PRODUCTION_SEQUENCE.indexOf(project.status);
  const next = nextProductionStatus(project.status);
  return (
    <div className="space-y-5">
      <Panel title="Production stages">
        <ol className="grid gap-2 px-4 py-4 sm:grid-cols-5" aria-label="Production stages">
          {PRODUCTION_SEQUENCE.map((status, i) => (
            <li key={status} className="flex flex-col gap-2" aria-current={i === index ? "step" : undefined}>
              <span className={`h-0.5 w-full ${index >= 0 && i <= index ? "bg-foreground" : "bg-border"}`} aria-hidden="true" />
              <span className={`text-[11px] ${i === index ? "text-foreground" : "text-muted-foreground"}`}>{STATUS_LABEL[status]}</span>
            </li>
          ))}
        </ol>
        <div className="space-y-3 border-t border-border px-4 py-4">
          {next ? (
            <CommandAction command="advance_production" variant="primary" />
          ) : index < 0 ? (
            <p className="text-[12px] text-muted-foreground">
              Production starts once it is authorized on the Approvals tab{project.production_authorized_at ? "" : " (accepted quote, payment and approved artwork)"}.
            </p>
          ) : (
            <p className="text-[12px] text-muted-foreground">This project is complete.</p>
          )}
          <Link
            to="/studio/production/$code"
            params={{ code: project.project_code }}
            className="inline-flex min-h-[44px] items-center border border-border px-4 text-[12.5px] hover:border-foreground"
          >
            Open the production tracker (items, stages, team)
          </Link>
        </div>
      </Panel>
    </div>
  );
}

/* ---------------- Communications ---------------- */

export function CommunicationsTab() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Consultations />
        <Messages />
        <Panel title="Post an update" id="post-update">
          <div className="px-4 py-4">
            <CommandAction command="post_update" label="Write an update or internal note" />
          </div>
        </Panel>
      </div>
      <Deliveries />
    </div>
  );
}

function Deliveries() {
  const { view, reload } = useProject();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const retry = async (delivery) => {
    if (busy) return;
    setBusy(delivery.id);
    setError(null);
    try {
      const result = await retryNotification({ data: { id: delivery.id, attempts: delivery.attempts } });
      if (result.ok) toast.success(result.already ? "Already sent." : "Sent.");
      else setError({ message: result.message || "Still failing. The message is kept; try again later.", retryable: true, id: delivery.id });
      await reload();
    } catch (err) {
      setError({ ...describeError(err), id: delivery.id });
    } finally {
      setBusy("");
    }
  };
  return (
    <Panel title={`Notifications (${view.deliveries.length})`} id="notifications">
      {view.deliveries.length ? (
        <ul className="divide-y divide-border">
          {view.deliveries.map((d) => (
            <li key={d.id} id={`delivery-${d.id}`} className="scroll-mt-24 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12.5px]">{d.subject}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                    To {d.audience === "studio" ? "studio" : "client"} ({d.recipient || "no recipient"}) · {d.attempts} attempt{d.attempts === 1 ? "" : "s"} · {formatDateTime(d.last_attempt_at || d.created_date)}
                  </p>
                  {d.status !== "sent" && d.last_error ? <p className="mt-1 text-[11.5px] text-destructive">{d.last_error}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[11px] ${d.status === "sent" ? "text-muted-foreground" : "text-destructive"}`}>{d.status}</span>
                  {d.retryable ? (
                    <Button variant="secondary" className="min-h-[36px]" pending={busy === d.id} onClick={() => retry(d)}>
                      Resend
                    </Button>
                  ) : null}
                </div>
              </div>
              {error?.id === d.id ? <ErrorNotice error={error} onRetry={() => retry(d)} className="mt-2" /> : null}
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No notifications recorded for this project yet.</Empty>
      )}
      <p className="border-t border-border px-4 py-2 text-[10.5px] text-muted-foreground">Resending sends the same message again. It never repeats the action that triggered it.</p>
    </Panel>
  );
}

function Messages() {
  const { view, reload } = useProject();
  const [busy, setBusy] = useState("");
  const toggle = async (message) => {
    setBusy(message.id);
    try {
      await markMessageHandled({ data: { id: message.id, status: message.status === "new" ? "handled" : "new" } });
      await reload();
    } catch (err) {
      toast.error(describeError(err).message);
    } finally {
      setBusy("");
    }
  };
  return (
    <Panel title={`Client messages (${view.messages.length})`} id="messages">
      {view.messages.length ? (
        <ul className="divide-y divide-border">
          {view.messages.map((m) => (
            <li key={m.id} id={`message-${m.id}`} className="scroll-mt-24 px-4 py-3">
              <p className="whitespace-pre-line text-[12.5px] leading-relaxed">{m.message}</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10.5px] text-muted-foreground">
                  {m.name} · {formatDateTime(m.created_date)} · {m.source === "portal" ? "project page" : "website"}
                </p>
                <Button variant="secondary" className="min-h-[36px]" pending={busy === m.id} onClick={() => toggle(m)}>
                  {m.status === "new" ? "Mark handled" : "Reopen"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No messages from the client.</Empty>
      )}
    </Panel>
  );
}

const CONSULT_STATUS = { required: "Times needed", proposed: "Times proposed — waiting on the client", scheduled: "Scheduled", completed: "Completed", cancelled: "Cancelled" };

function Consultations() {
  const { view } = useProject();
  const open = view.consultations.filter((c) => ["required", "proposed", "scheduled"].includes(c.status));
  const closed = view.consultations.filter((c) => !["required", "proposed", "scheduled"].includes(c.status));
  return (
    <Panel title="Consultation" id="consultation">
      <div className="space-y-4 px-4 py-4">
        {open.map((c) => (
          <ConsultationCard key={c.id} consultation={c} />
        ))}
        {!open.length ? (
          <>
            <p className="text-[12px] text-muted-foreground">No consultation open.</p>
            <ProposeTimes />
            <CommandAction command="require_consultation" label="Flag as required (propose times later)" />
          </>
        ) : null}
        {closed.length ? (
          <details className="text-[12px]">
            <summary className="cursor-pointer text-muted-foreground">Past consultations ({closed.length})</summary>
            <ul className="mt-2 space-y-2">
              {closed.map((c) => (
                <li key={c.id}>
                  {CONSULT_STATUS[c.status]} {c.scheduled_start ? `· ${formatDateTime(c.scheduled_start)}` : ""}
                  {c.outcome ? <span className="block text-muted-foreground">Outcome: {c.outcome}</span> : null}
                  {c.cancelled_reason ? <span className="block text-muted-foreground">Reason: {c.cancelled_reason}</span> : null}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </Panel>
  );
}

function ConsultationCard({ consultation: c }) {
  const { reload } = useProject();
  const [busy, setBusy] = useState(false);
  const ended = c.status === "scheduled" && new Date(c.scheduled_end).getTime() < Date.now();
  const retry = async () => {
    setBusy(true);
    try {
      const result = await retryCalendar({ data: { consultation_id: c.id } });
      if (result.ok) toast.success("Calendar invitation created.");
      else toast.error(result.calendar_error || "Calendar still failing.");
      await reload();
    } catch (err) {
      toast.error(describeError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div id={`consultation-${c.id}`} className="scroll-mt-24 space-y-3 border border-border p-3">
      <p className="text-[12.5px] font-medium">{CONSULT_STATUS[c.status]}</p>
      <dl className="grid gap-x-4 sm:grid-cols-2">
        <KeyValue label="Reason">{c.reason}</KeyValue>
        <KeyValue label="Requested by">{c.requested_by === "client" ? "Client" : "Studio"}</KeyValue>
        {c.status === "proposed" ? (
          <KeyValue label="Proposed times">
            {(c.proposed_slots ?? []).map((s) => (
              <span key={s.start} className="block">
                {formatDateTime(s.start)}
              </span>
            ))}
          </KeyValue>
        ) : null}
        {c.status === "scheduled" ? (
          <>
            <KeyValue label="When">{`${formatDateTime(c.scheduled_start)} (${c.duration_minutes || 30} min)`}</KeyValue>
            <KeyValue label="Calendar">
              {c.calendar_status === "created" ? (
                <>
                  Invitation sent{c.meet_link ? " · " : ""}
                  {c.meet_link ? (
                    <a href={c.meet_link} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                      Meet link
                    </a>
                  ) : null}
                  {c.calendar_link ? (
                    <a href={c.calendar_link} target="_blank" rel="noreferrer" className="ml-2 underline underline-offset-4">
                      Open event
                    </a>
                  ) : null}
                </>
              ) : (
                <span className="text-destructive">{c.calendar_status === "failed" ? `Not created: ${c.calendar_error}` : "Pending"}</span>
              )}
            </KeyValue>
          </>
        ) : null}
      </dl>
      {c.status === "scheduled" && c.calendar_status !== "created" ? (
        <Button variant="secondary" pending={busy} onClick={retry}>
          Retry calendar invitation
        </Button>
      ) : null}
      {["required", "proposed"].includes(c.status) ? <ProposeTimes consultation={c} /> : null}
      {c.status === "scheduled" ? <CommandAction command="complete_consultation" keySuffix={c.id} hidden={{ consultation_id: c.id }} variant={ended ? "primary" : "secondary"} /> : null}
      <CommandAction command="cancel_consultation" keySuffix={c.id} hidden={{ consultation_id: c.id }} />
    </div>
  );
}

const localInput = (offsetDays, hour) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  d.setHours(hour, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function ProposeTimes({ consultation }) {
  const { view, user, cmd, openAction, setOpenAction } = useProject();
  const key = consultation ? `propose:${consultation.id}` : "propose";
  const open = openAction === key;
  const [form, setForm, clearDraft] = useDraft(draftKey(user, view.project, key), { slots: [localInput(2, 10), localInput(3, 14)], duration: "30", message: "", reason: "" });
  const [problem, setProblem] = useState("");
  if (!view.allowed.includes("propose_consultation")) return null;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
  const submit = async (event) => {
    event.preventDefault();
    const slots = form.slots.filter(Boolean).map((value) => ({ start: new Date(value).toISOString() }));
    if (!slots.length) return setProblem("Add at least one time.");
    if (slots.some((s) => new Date(s.start).getTime() <= Date.now())) return setProblem("Every time must be in the future.");
    if (!consultation && !form.reason.trim()) return setProblem("Say what the consultation is for.");
    setProblem("");
    const result = await cmd.run(
      "propose_consultation",
      { consultation_id: consultation?.id || "", slots, duration_minutes: Number(form.duration) || 30, timezone, message: form.message, reason: form.reason },
      { success: "Times sent to the client." },
    );
    if (result.ok) {
      clearDraft();
      setOpenAction("");
    }
  };
  if (!open) {
    return (
      <Button variant={consultation ? "primary" : "secondary"} onClick={() => setOpenAction(key)}>
        {consultation?.status === "proposed" ? "Propose different times" : "Propose consultation times"}
      </Button>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3 border border-border p-3" noValidate>
      <p className="text-[11px] uppercase tracking-[0.18em]">Propose times</p>
      {!consultation ? (
        <label className="block text-[12.5px]">
          What it is for
          <TextInput value={form.reason} onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} className="mt-1" maxLength={1000} />
        </label>
      ) : null}
      {form.slots.map((slot, i) => (
        <div key={i} className="flex gap-2">
          <label className="flex-1 text-[12.5px]">
            Option {i + 1} <span className="text-[11px] text-muted-foreground">({timezone})</span>
            <TextInput type="datetime-local" value={slot} onChange={(e) => setForm((p) => ({ ...p, slots: p.slots.map((s, j) => (j === i ? e.target.value : s)) }))} className="mt-1" />
          </label>
          {form.slots.length > 1 ? (
            <Button variant="quiet" className="self-end" onClick={() => setForm((p) => ({ ...p, slots: p.slots.filter((_, j) => j !== i) }))} aria-label={`Remove option ${i + 1}`}>
              Remove
            </Button>
          ) : null}
        </div>
      ))}
      {form.slots.length < 5 ? (
        <Button variant="secondary" onClick={() => setForm((p) => ({ ...p, slots: [...p.slots, localInput(4, 11)] }))}>
          Add another time
        </Button>
      ) : null}
      <label className="block text-[12.5px]">
        Length
        <select value={form.duration} onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))} className="mt-1 min-h-[48px] w-full border border-border bg-card px-3">
          {["15", "30", "45", "60", "90"].map((m) => (
            <option key={m} value={m}>
              {m} minutes
            </option>
          ))}
        </select>
      </label>
      <label className="block text-[12.5px]">
        Message for the client <span className="text-[11px] text-muted-foreground">optional</span>
        <TextInput value={form.message} onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))} className="mt-1" maxLength={1000} />
      </label>
      {problem ? (
        <p role="alert" className="text-[11.5px] text-destructive">
          {problem}
        </p>
      ) : null}
      <ErrorNotice error={cmd.error?.command === "propose_consultation" ? cmd.error : null} />
      <div className="flex gap-2">
        <Button type="submit" pending={cmd.pending === "propose_consultation"}>
          Send times to the client
        </Button>
        <Button variant="secondary" onClick={() => setOpenAction("")}>
          Close
        </Button>
      </div>
    </form>
  );
}
