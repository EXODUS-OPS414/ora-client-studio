// The client's project page: where the project stands, what (if anything) they need to do, and
// the tabs to do it. Everything here comes from clientProjectView, which carries no internal data.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { CLIENT_TABS, formatMoney } from "@/lib/workflow-model";
import { useCommand } from "@/lib/useCommand";
import { useDraft } from "@/lib/useDraft";
import { clientCommand } from "@/lib/workflow-fns";
import { TextArea } from "@/components/intake/fields";
import { Breadcrumbs, Button, Empty, ErrorNotice, KeyValue, Panel, TabLinks } from "@/components/workflow/ui";
import { FileUploader } from "@/components/workflow/FileUploader";
import { ProjectBoard } from "@/components/workflow/ProjectBoard";
import { QuoteLines } from "@/components/workflow/QuoteLines";
import { DeliveryCard, IssuesCard, PaymentCard, ReorderCard } from "@/components/portal/ClientOrderCards";
import { cn } from "@/lib/utils";

export function ClientProject({ view, user, tab, reload }) {
  const cmd = useCommand(clientCommand, { projectId: view.project.id, onDone: reload });
  const { project, stage } = view;
  const draftPrefix = `client:${user?.id ?? "me"}:${project.id}`;
  const counts = {
    approvals: view.approvals.filter((a) => a.status === "pending").length,
    consultation: view.consultations.filter((c) => c.status === "proposed" && c.proposed_slots.length).length,
  };
  const closed = ["completed", "cancelled"].includes(project.status);
  const tabLink = (key) => ({ to: "/projects/$code", params: { code: project.project_code }, search: { tab: key === "overview" ? undefined : key } });
  const shared = { view, cmd, draftPrefix, reload, closed };

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 sm:py-10 lg:px-8">
      <Breadcrumbs items={[{ label: "My Projects", to: "/projects" }, { label: project.project_code }]} />
      <div className="mt-4 border-b border-border pb-6">
        <p className="text-[10.5px] uppercase tracking-[0.2em] text-muted-foreground">{project.project_code}</p>
        <h1 className="mt-2 font-display text-[clamp(1.8rem,4vw,2.6rem)] leading-tight tracking-[-0.01em]">{project.title}</h1>
        <p className="mt-2 text-[13px] text-muted-foreground">{stage.summary}</p>
      </div>

      <StageTracker view={view} />

      {stage.actions.length ? (
        <div className="mt-5 border-l-2 border-foreground bg-pub-plane p-6" role="status">
          <p className="text-[11px] uppercase tracking-[0.18em]">Waiting on you</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {stage.actions.map((action) => (
              <li key={action.key}>
                <Link {...tabLink(action.tab)} hash={action.anchor ? action.anchor : action.key === "consultation" ? "consultation" : action.key === "quote" ? `quote-${action.id}` : action.key === "files" ? `file-${action.id}` : `approval-${action.id}`} className="inline-flex min-h-[44px] items-center gap-2 bg-foreground px-4 text-[12.5px] text-primary-foreground">
                  {action.label}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-5 text-[12.5px] text-muted-foreground">{closed ? "" : "Nothing is needed from you right now. The studio will email you when it is."}</p>
      )}

      <div className="mt-6">
        <TabLinks tabs={CLIENT_TABS} current={tab} linkProps={tabLink} label="Project sections" counts={counts} />
      </div>
      <div className="mt-5">
        {tab === "overview" ? <Overview {...shared} /> : null}
        {tab === "board" ? <ProjectBoard projectId={project.id} notes={view.board} studio={false} draftPrefix={draftPrefix} reload={reload} closed={project.status === "cancelled"} /> : null}
        {tab === "approvals" ? <Approvals {...shared} /> : null}
        {tab === "consultation" ? <Consultation {...shared} /> : null}
        {tab === "files" ? <Files {...shared} /> : null}
        {tab === "messages" ? <Messages {...shared} /> : null}
      </div>
    </div>
  );
}

function StageTracker({ view }) {
  const { stage, stages } = view;
  return (
    <div className="mt-6">
      <ol className="grid gap-2 sm:grid-cols-6" aria-label="Project stages">
        {stages.map((s, index) => {
          const done = stage.index >= 0 && (index < stage.index || stage.complete);
          const active = stage.index === index && !stage.paused && !stage.closed && !stage.complete;
          return (
            <li key={s.key} className="flex flex-col gap-2" aria-current={active ? "step" : undefined}>
              <span className={cn("h-0.5 w-full", done || active ? "bg-foreground" : "bg-border")} aria-hidden="true" />
              <span className={cn("text-[11px] leading-snug", active ? "text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/60")}>
                {s.label}
                <span className="sr-only">{done ? " (done)" : active ? " (current)" : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {stage.paused ? <p className="mt-3 text-[12px] text-muted-foreground">Paused — the studio will be in touch.</p> : null}
    </div>
  );
}

function Overview({ view, cmd, draftPrefix }) {
  const { project } = view;
  // Only show a proof already shared in this client view. No catalog or marketing fallback.
  const active = view.approvals.find((a) => a.status === "pending" && ["artwork", "revision"].includes(a.kind));
  const proof = active?.file_ids?.map((id) => view.files.find((f) => f.id === id))
    .find((file) => file?.url && /\.(png|jpe?g|webp)$/i.test(file.file_name));
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <PaymentCard view={view} />
        <DeliveryCard view={view} cmd={cmd} draftPrefix={draftPrefix} />
        <IssuesCard view={view} cmd={cmd} draftPrefix={draftPrefix} />
        <Panel title="Updates">
          {view.events.length ? (
            <ol className="divide-y divide-border">
              {view.events.slice(0, 12).map((e) => (
                <li key={e.id} className="px-4 py-3">
                  <p className="whitespace-pre-line text-[13px] leading-relaxed">{e.summary}</p>
                  {e.body ? <p className="mt-1 whitespace-pre-line text-[12px] text-muted-foreground">{e.body}</p> : null}
                  <p className="mt-1 text-[10.5px] text-muted-foreground">
                    {formatDateTime(e.occurred_at)} · {e.by === "you" ? "You" : "ORA studio"}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>No updates yet.</Empty>
          )}
        </Panel>
      </div>
      <div className="space-y-5">
        {proof && (
          <Link to="/projects/$code" params={{ code: project.project_code }} search={{ tab: "approvals" }}
            className="block bg-pub-plane p-4 text-[13px]">
            <img src={proof.url} alt={proof.file_name} className="mb-3 max-h-[320px] w-full object-contain" />
            Review artwork ↗
          </Link>
        )}
        <ReorderCard view={view} />
        <Panel title="Your request">
          <dl className="px-4 py-2">
            <KeyValue label="Submitted">{formatDate(project.submitted_at)}</KeyValue>
            <KeyValue label="Requested date">{formatDate(project.target_date) || "Flexible"}</KeyValue>
            {project.confirmed_delivery ? <KeyValue label="Confirmed delivery">{formatDate(project.confirmed_delivery)}</KeyValue> : null}
            {project.organization_name ? <KeyValue label="Organization">{project.organization_name}</KeyValue> : null}
            <KeyValue label="Quantity">{project.quantity_label || project.quantity_range}</KeyValue>
            <KeyValue label="Garments">{view.items.map((i) => i.garment_category).join(", ") || project.garment_categories.join(", ")}</KeyValue>
            <KeyValue label="Revisions included">{`${view.revision.allowance} (${view.revision.remaining} left)`}</KeyValue>
          </dl>
          {project.brief ? <p className="whitespace-pre-line border-t border-border px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">{project.brief}</p> : null}
        </Panel>
      </div>
    </div>
  );
}

/* ---------------- Approvals ---------------- */

function Approvals({ view, cmd, draftPrefix }) {
  const pendingQuote = view.quotes.find((q) => q.status === "sent");
  const pendingArtwork = view.approvals.find((a) => (a.kind === "artwork" || a.kind === "revision") && a.status === "pending");
  const history = view.approvals.filter((a) => a.status !== "pending");
  return (
    <div className="space-y-5">
      {pendingQuote ? <QuoteDecision quote={pendingQuote} view={view} cmd={cmd} draftPrefix={draftPrefix} /> : null}
      {pendingArtwork ? <ArtworkDecision approval={pendingArtwork} view={view} cmd={cmd} draftPrefix={draftPrefix} /> : null}
      {!pendingQuote && !pendingArtwork ? (
        <Panel title="Approvals">
          <Empty>Nothing is waiting for your approval. The studio emails you when a quote or artwork is ready.</Empty>
        </Panel>
      ) : null}
      {view.quotes.filter((q) => q.status !== "sent").map((q) => (
        <Panel key={q.id} title={`Quote v${q.version}`} action={<span className="text-[11px] text-muted-foreground">{q.status === "accepted" ? "Accepted" : q.status === "declined" ? "Declined" : "Changes requested"}</span>}>
          <QuoteLines quote={q} />
        </Panel>
      ))}
      {history.length ? (
        <Panel title="Decisions">
          <ol className="divide-y divide-border">
            {history.map((a) => (
              <li key={a.id} id={`approval-${a.id}`} className="px-4 py-3 text-[12.5px]">
                {a.subject_label} — {a.status.replace(/_/g, " ")} {a.decided_at ? `· ${formatDateTime(a.decided_at)}` : ""} {a.decided_by === "studio" ? "(studio)" : ""}
                {a.decision_note ? <span className="block text-[12px] text-muted-foreground">“{a.decision_note}”</span> : null}
              </li>
            ))}
          </ol>
        </Panel>
      ) : null}
    </div>
  );
}

function QuoteDecision({ quote, view, cmd, draftPrefix }) {
  const [choice, setChoice] = useState("");
  const [form, setForm, clear] = useDraft(`${draftPrefix}:quote:${quote.id}`, { note: "" });
  const respond = async (response) => {
    const result = await cmd.run("respond_quote", { quote_id: quote.id, response, note: form.note.trim() }, {
      success: response === "approved" ? "Quote accepted. The studio will confirm payment arrangements." : "Sent to the studio.",
    });
    if (result.ok) {
      clear({ note: "" });
      setChoice("");
    }
  };
  const expired = quote.valid_until && quote.valid_until < new Date().toISOString().slice(0, 10);
  return (
    <Panel title={`Your quote · v${quote.version}`} id={`quote-${quote.id}`}>
      {quote.client_message ? <p className="whitespace-pre-line border-b border-border px-4 py-3 text-[13px] leading-relaxed">{quote.client_message}</p> : null}
      <QuoteLines quote={quote} />
      <dl className="grid gap-x-6 border-t border-border px-4 py-2 sm:grid-cols-3">
        <KeyValue label="Valid until">{quote.valid_until ? formatDate(quote.valid_until) : ""}</KeyValue>
        <KeyValue label="Lead time">{quote.lead_time}</KeyValue>
        <KeyValue label="Deposit">{quote.deposit_amount ? formatMoney(quote.deposit_amount, quote.currency) : "None"}</KeyValue>
      </dl>
      {quote.terms ? <p className="whitespace-pre-line border-t border-border px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">{quote.terms}</p> : null}
      <div className="space-y-3 border-t border-border px-4 py-4">
        {expired ? <p className="text-[12px] text-destructive">This quote's valid-until date has passed. You can still respond; the studio will confirm.</p> : null}
        {choice && choice !== "approved" ? (
          <div>
            <label htmlFor={`quote-note-${quote.id}`} className="block text-[12.5px] font-medium">
              {choice === "declined" ? "Tell the studio why (required)" : "What should change? (required)"}
            </label>
            <TextArea id={`quote-note-${quote.id}`} value={form.note} onChange={(e) => setForm({ note: e.target.value })} maxLength={2000} className="mt-2" />
          </div>
        ) : null}
        <ErrorNotice error={cmd.error?.command === "respond_quote" ? cmd.error : null} onRetry={() => respond(choice || "approved")} />
        {choice === "approved" ? (
          <div className="border border-foreground p-3">
            <p className="text-[12.5px]">Accept quote v{quote.version} for {formatMoney(quote.total, quote.currency)}? Nothing is produced until payment is arranged and you approve the artwork.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => respond("approved")} pending={cmd.pending === "respond_quote"}>
                Accept quote
              </Button>
              <Button variant="secondary" onClick={() => setChoice("")}>
                Back
              </Button>
            </div>
          </div>
        ) : choice ? (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => respond(choice)} pending={cmd.pending === "respond_quote"} disabled={!form.note.trim()}>
              {choice === "declined" ? "Decline quote" : "Send change request"}
            </Button>
            <Button variant="secondary" onClick={() => setChoice("")}>
              Back
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setChoice("approved")}>Accept…</Button>
            <Button variant="secondary" onClick={() => setChoice("changes_requested")}>
              Request changes
            </Button>
            <Button variant="quiet" onClick={() => setChoice("declined")}>
              Decline
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

function ArtworkDecision({ approval, view, cmd, draftPrefix }) {
  const [mode, setMode] = useState("");
  const [form, setForm, clear] = useDraft(`${draftPrefix}:artwork:${approval.id}`, { note: "", accept_extra: false });
  const files = approval.file_ids.map((id) => view.files.find((f) => f.id === id)).filter(Boolean);
  const extra = !view.revision.next_included;
  const respond = async (decision) => {
    const result = await cmd.run(
      "respond_artwork",
      { approval_id: approval.id, decision, note: form.note.trim(), ...(decision === "changes_requested" && extra ? { accept_extra: !!form.accept_extra } : {}) },
      { success: decision === "approved" ? "Artwork approved. Thank you." : "Your changes are with the studio." },
    );
    if (result.ok) {
      clear({ note: "", accept_extra: false });
      setMode("");
    }
  };
  return (
    <Panel title={approval.subject_label || "Artwork for approval"} id={`approval-${approval.id}`}>
      {approval.request_note ? <p className="whitespace-pre-line border-b border-border px-4 py-3 text-[13px] leading-relaxed">{approval.request_note}</p> : null}
      <ul className="grid gap-3 px-4 py-4 sm:grid-cols-2">
        {files.map((file) => (
          <li key={file.id} className="border border-border">
            {file.url && /\.(png|jpe?g|webp)$/i.test(file.file_name) ? <img src={file.url} alt={file.file_name} className="max-h-[360px] w-full object-contain" /> : null}
            {file.url ? (
              <a href={file.url} target="_blank" rel="noreferrer" className="flex min-h-[44px] items-center gap-1.5 px-3 text-[12.5px] underline-offset-4 hover:underline">
                {file.file_name} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <p className="px-3 py-2 text-[12.5px]">{file.file_name}</p>
            )}
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t border-border px-4 py-4">
        <p className="text-[11.5px] text-muted-foreground">
          Revision rounds: {view.revision.used} of {view.revision.allowance} included used.
        </p>
        {mode === "changes" ? (
          <>
            <label htmlFor={`art-note-${approval.id}`} className="block text-[12.5px] font-medium">
              Describe the changes (required)
            </label>
            <TextArea id={`art-note-${approval.id}`} value={form.note} onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))} maxLength={2000} />
            {extra ? (
              <label className="flex items-start gap-3 border border-[#B98A2F]/60 p-3 text-[12.5px]">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-foreground" checked={!!form.accept_extra} onChange={(e) => setForm((p) => ({ ...p, accept_extra: e.target.checked }))} />
                <span>
                  This would be revision round {view.revision.next_number}. Your quote includes {view.revision.allowance}, so this round is charged separately. I accept the extra charge.
                </span>
              </label>
            ) : (
              <p className="text-[11.5px] text-muted-foreground">This uses revision round {view.revision.next_number} of {view.revision.allowance} included.</p>
            )}
          </>
        ) : null}
        <ErrorNotice error={cmd.error?.command === "respond_artwork" ? cmd.error : null} onRetry={() => respond(mode === "changes" ? "changes_requested" : "approved")} />
        {mode === "approve" ? (
          <div className="border border-foreground p-3">
            <p className="text-[12.5px]">Approve this artwork? The studio uses it for production once everything else is in place.</p>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => respond("approved")} pending={cmd.pending === "respond_artwork"}>
                Approve artwork
              </Button>
              <Button variant="secondary" onClick={() => setMode("")}>
                Back
              </Button>
            </div>
          </div>
        ) : mode === "changes" ? (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => respond("changes_requested")} pending={cmd.pending === "respond_artwork"} disabled={!form.note.trim() || (extra && !form.accept_extra)}>
              Send changes
            </Button>
            <Button variant="secondary" onClick={() => setMode("")}>
              Back
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setMode("approve")}>Approve…</Button>
            <Button variant="secondary" onClick={() => setMode("changes")}>
              Request changes
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

/* ---------------- Consultation ---------------- */

function Consultation({ view, cmd, draftPrefix, closed }) {
  const proposed = view.consultations.find((c) => c.status === "proposed");
  const scheduled = view.consultations.find((c) => c.status === "scheduled");
  const required = view.consultations.find((c) => c.status === "required");
  const [slot, setSlot] = useState("");
  const [form, setForm, clear] = useDraft(`${draftPrefix}:consultation`, { reason: "" });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fmt = (iso) => new Date(iso).toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return (
    <Panel title="Consultation" id="consultation">
      <div className="space-y-4 px-4 py-4">
        {scheduled ? (
          <div>
            <p className="text-[13px]">
              Booked for <strong>{fmt(scheduled.scheduled_start)}</strong> ({scheduled.duration_minutes || 30} minutes).
            </p>
            {scheduled.meet_link ? (
              <a href={scheduled.meet_link} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[44px] items-center bg-foreground px-4 text-[12.5px] text-primary-foreground">
                Join the video call
              </a>
            ) : (
              <p className="mt-1 text-[12px] text-muted-foreground">{scheduled.calendar_ready ? "A calendar invitation was sent to your email." : "Your calendar invitation is on its way."}</p>
            )}
          </div>
        ) : proposed && proposed.proposed_slots.length ? (
          <fieldset>
            <legend className="text-[13px]">Choose the time that suits you ({proposed.duration_minutes || 30} minutes, shown in your time zone, {tz}).</legend>
            <div className="mt-3 space-y-2">
              {proposed.proposed_slots.map((s) => (
                <label key={s.start} className={cn("flex min-h-[48px] cursor-pointer items-center gap-3 border px-3 text-[13px]", slot === s.start ? "border-foreground" : "border-border")}>
                  <input type="radio" name="slot" value={s.start} checked={slot === s.start} onChange={() => setSlot(s.start)} className="h-4 w-4 accent-foreground" />
                  {fmt(s.start)}
                </label>
              ))}
            </div>
            <ErrorNotice error={cmd.error?.command === "book_consultation" ? cmd.error : null} className="mt-3" onRetry={() => cmd.run("book_consultation", { consultation_id: proposed.id, start: slot })} />
            <Button className="mt-3" disabled={!slot} pending={cmd.pending === "book_consultation"} onClick={() => cmd.run("book_consultation", { consultation_id: proposed.id, start: slot }, { success: "Booked. A calendar invitation is on its way." })}>
              Book this time
            </Button>
          </fieldset>
        ) : required ? (
          <p className="text-[13px] text-muted-foreground">You asked for a consultation. The studio will propose times shortly.</p>
        ) : proposed ? (
          <p className="text-[13px] text-muted-foreground">The proposed times have passed. The studio will send new ones; you can also message them.</p>
        ) : closed ? (
          <Empty>No consultation for this project.</Empty>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!form.reason.trim()) return;
              const result = await cmd.run("request_consultation", { reason: form.reason.trim() }, { success: "Request sent. The studio will propose times." });
              if (result.ok) clear({ reason: "" });
            }}
            className="space-y-3"
          >
            <label htmlFor="consult-reason" className="block text-[13px]">
              Would a conversation help? Tell the studio what you would like to discuss.
            </label>
            <TextArea id="consult-reason" value={form.reason} onChange={(e) => setForm({ reason: e.target.value })} maxLength={1000} />
            <ErrorNotice error={cmd.error?.command === "request_consultation" ? cmd.error : null} />
            <Button type="submit" disabled={!form.reason.trim()} pending={cmd.pending === "request_consultation"}>
              Request a consultation
            </Button>
          </form>
        )}
      </div>
    </Panel>
  );
}

/* ---------------- Files and messages ---------------- */

function Files({ view, cmd, closed }) {
  const mine = view.files.filter((f) => f.from === "you");
  const studio = view.files.filter((f) => f.from === "studio");
  const row = (file) => (
    <li key={file.id} id={`file-${file.id}`} className="px-4 py-3">
      {file.url ? (
        <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12.5px] underline-offset-4 hover:underline">
          {file.file_name} <ExternalLink className="h-3 w-3" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ) : (
        <span className="text-[12.5px]">{file.file_name}</span>
      )}
      <p className="mt-0.5 text-[10.5px] text-muted-foreground">{formatDateTime(file.created_date)}</p>
      {file.note ? <p className="mt-1 text-[12px] text-destructive">The studio asks: {file.note}</p> : null}
    </li>
  );
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel
        title={`Your files (${mine.length})`}
        action={
          closed ? null : (
            <FileUploader label="Add files" onUploaded={(files) => cmd.run("add_files", { files }, { success: "Files added. The studio has been told." })} />
          )
        }
      >
        <ErrorNotice error={cmd.error?.command === "add_files" ? cmd.error : null} className="m-4" />
        {mine.length ? <ul className="divide-y divide-border">{mine.map(row)}</ul> : <Empty>No files yet. Logos, references and briefs help the studio.</Empty>}
      </Panel>
      <Panel title={`From the studio (${studio.length})`}>{studio.length ? <ul className="divide-y divide-border">{studio.map(row)}</ul> : <Empty>The studio has not shared files yet.</Empty>}</Panel>
    </div>
  );
}

function Messages({ view, cmd, draftPrefix }) {
  const [form, setForm, clear] = useDraft(`${draftPrefix}:message`, { message: "" });
  const thread = view.events.filter((e) => ["client_message", "studio_update"].includes(e.type) || e.type === "client_update");
  const send = async (event) => {
    event.preventDefault();
    if (!form.message.trim()) return;
    const result = await cmd.run("send_message", { message: form.message.trim() }, { success: "Message sent to the studio." });
    if (result.ok) clear({ message: "" });
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Panel title="Messages">
        {thread.length ? (
          <ol className="divide-y divide-border">
            {thread.map((e) => (
              <li key={e.id} className={cn("px-4 py-3", e.by === "you" ? "bg-background/50" : "")}>
                <p className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">{e.by === "you" ? "You" : "ORA studio"}</p>
                <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed">{e.summary}</p>
                {e.body ? <p className="mt-1 whitespace-pre-line text-[12.5px]">{e.body}</p> : null}
                <p className="mt-1 text-[10.5px] text-muted-foreground">{formatDateTime(e.occurred_at)}</p>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>No messages yet.</Empty>
        )}
      </Panel>
      <Panel title="Message the studio">
        <form onSubmit={send} className="space-y-3 px-4 py-4">
          <label htmlFor="client-message" className="sr-only">
            Your message
          </label>
          <TextArea id="client-message" value={form.message} onChange={(e) => setForm({ message: e.target.value })} maxLength={2000} placeholder="Questions, changes, details the studio should know" />
          <ErrorNotice error={cmd.error?.command === "send_message" ? cmd.error : null} />
          <Button type="submit" disabled={!form.message.trim()} pending={cmd.pending === "send_message"}>
            Send
          </Button>
          <p className="text-[11px] text-muted-foreground">Your text is kept on this device until it is sent.</p>
        </form>
      </Panel>
    </div>
  );
}
