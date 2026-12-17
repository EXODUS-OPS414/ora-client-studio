import { useState } from "react";
import { toast } from "sonner";
import { formatDateTime } from "@/lib/format";
import { retryConsultationCalendar } from "@/lib/consultation-fns";
import { describeError } from "@/lib/useCommand";
import { useDraft } from "@/lib/useDraft";
import { TextInput } from "@/components/intake/fields";
import { Button, ErrorNotice, KeyValue, Panel } from "@/components/workflow/ui";
import { CommandAction, draftKey, useProject } from "@/components/studio/project/context";
import { ActionRequests } from "@/components/studio/project/ActionRequests";
import { ProjectTimeline } from "@/components/studio/project/ProjectTimeline";
import { EmailReplies } from "@/components/studio/project/EmailReplies";
import { BookingLink } from "@/components/studio/project/BookingLink";
import { ConfirmRequest } from "@/components/studio/project/ConfirmRequest";

/* ---------------- Communications ---------------- */

export function CommunicationsTab() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Panel title="Send to the client" id="post-update">
          <div className="space-y-4 px-4 py-4">
            <CommandAction
              command="post_update"
              label="Send client update"
              hint="Customer-visible and emailed by default when the project has an address."
            />
            <CommandAction
              command="internal_note"
              label="Add internal note"
              hint="Private to the studio. Never notifies the client."
            />
            <CommandAction
              command="request_client_action"
              label="Request client action"
              hint="Recorded as outstanding until you mark it resolved or cancelled."
            />
            <CommandAction
              command="log_phone_follow_up"
              label="Log phone follow-up"
              hint="Records a call you made. Sends nothing automatically."
            />
          </div>
        </Panel>
        <ActionRequests />
        <Consultations />
        <EmailReplies />
      </div>
      <ProjectTimeline />
    </div>
  );
}

// The separate deliveries and messages panels were replaced by one consolidated timeline
// (ProjectTimeline.jsx) so a message and its delivery appear once, together.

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
      const result = await retryConsultationCalendar({ data: { consultation_id: c.id } });
      if (result.calendar?.calendar_status && result.calendar.calendar_status !== "failed") toast.success("Calendar invitation saved.");
      else toast.error(result.calendar?.calendar_error || "Calendar still failing.");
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
        {c.status === "proposed" && c.scheduled_start ? (
          <KeyValue label="Requested from the booking link">
            {`${formatDateTime(c.scheduled_start)} (${c.duration_minutes || 30} min)`}
            <span className="block text-[11.5px] text-muted-foreground">Not booked until you confirm it.</span>
          </KeyValue>
        ) : null}
        {c.status === "scheduled" ? (
          <>
            <KeyValue label="When">{`${formatDateTime(c.scheduled_start)} (${c.duration_minutes || 30} min)`}</KeyValue>
            <KeyValue label="Calendar">
              {["created", "updated"].includes(c.calendar_status) ? (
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
      {c.status === "scheduled" && !["created", "updated"].includes(c.calendar_status) ? (
        <Button variant="secondary" pending={busy} onClick={retry}>
          Retry calendar invitation
        </Button>
      ) : null}
      {["required", "proposed"].includes(c.status) && c.scheduled_start ? <ConfirmRequest consultation={c} /> : null}
      {["required", "proposed"].includes(c.status) ? <ProposeTimes consultation={c} /> : null}
      <BookingLink />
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