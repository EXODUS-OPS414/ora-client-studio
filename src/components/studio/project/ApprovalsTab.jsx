import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { Button, Empty, ErrorNotice, KeyValue, Panel } from "@/components/workflow/ui";
import { TextArea } from "@/components/intake/fields";
import { CommandAction, useProject } from "@/components/studio/project/context";

const KIND_LABEL = { quote: "Quote", artwork: "Artwork", revision: "Revision", extra_revision: "Extra revision accepted", production: "Production authorization" };
const STATUS_LABEL = { pending: "Waiting on the client", approved: "Approved", changes_requested: "Changes requested", declined: "Declined", cancelled: "Cancelled", superseded: "Replaced" };

export function ApprovalsTab() {
  const { view } = useProject();
  const gaps = view.production_gaps;
  const status = view.project.status;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-5">
        {view.allowed.includes("request_artwork_approval") ? <RequestArtwork /> : null}
        {status === "client_approval" ? (
          <Panel title="Production gate" id="production-gate">
            <div className="space-y-3 px-4 py-4">
              <ul className="space-y-1 text-[12.5px]">
                {[
                  ["Quote accepted by the client", !gaps.includes("no accepted quote")],
                  ["Payment recorded", !gaps.includes("payment not recorded")],
                  ["Latest artwork approved by the client", !gaps.some((g) => g.startsWith("artwork") || g.startsWith("no artwork"))],
                ].map(([label, ok]) => (
                  <li key={label} className={ok ? "" : "text-muted-foreground"}>
                    <span aria-hidden="true">{ok ? "✓" : "○"}</span> {label}
                    <span className="sr-only">{ok ? " (done)" : " (not yet)"}</span>
                  </li>
                ))}
              </ul>
              {gaps.length ? (
                <p className="text-[11.5px] text-muted-foreground">Production can be authorized once all three are done.</p>
              ) : (
                <CommandAction command="authorize_production" variant="primary" />
              )}
            </div>
          </Panel>
        ) : null}
        <Panel title={`Approvals (${view.approvals.length})`}>
          {view.approvals.length ? (
            <ol className="divide-y divide-border">
              {view.approvals.map((a) => (
                <li key={a.id} id={`approval-${a.id}`} className="scroll-mt-24 px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-[12.5px] font-medium">
                      {KIND_LABEL[a.kind] ?? a.kind}: {a.subject_label}
                    </p>
                    <span className={`text-[11px] ${a.status === "pending" ? "text-[#B98A2F]" : "text-muted-foreground"}`}>{STATUS_LABEL[a.status] ?? a.status}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Requested {formatDateTime(a.requested_at)} by {a.requested_by_name || a.requested_by_email || "studio"}
                    {a.decided_at ? ` · decided ${formatDateTime(a.decided_at)} by ${a.decided_by_name || a.decided_by_email}` : ""}
                  </p>
                  {a.request_note ? <p className="mt-1 text-[12px]">Note: {a.request_note}</p> : null}
                  {a.decision_note ? <p className="mt-1 text-[12px]">Response: “{a.decision_note}”</p> : null}
                  {a.file_ids?.length ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Files: {a.file_ids.map((id) => view.files.find((f) => f.id === id)?.file_name ?? "removed file").join(", ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <Empty>No approvals yet. Quote approvals appear when a quote is sent; artwork approvals when you send artwork.</Empty>
          )}
        </Panel>
      </div>
      <Revisions />
    </div>
  );
}

function RequestArtwork() {
  const { view, cmd } = useProject();
  const candidates = view.files.filter((f) => f.uploaded_by_role === "studio" || f.kind === "proof");
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState("");
  const round = view.rounds.find((r) => ["requested", "in_progress"].includes(r.status));
  const send = async () => {
    const result = await cmd.run("request_artwork_approval", { file_ids: selected, note }, { success: "Sent to the client for approval." });
    if (result.ok) {
      setSelected([]);
      setNote("");
    }
  };
  return (
    <Panel title={round ? `Deliver revision round ${round.number}` : "Send artwork for approval"} id="action-request_artwork_approval">
      <div className="space-y-4 px-4 py-4">
        {round ? <p className="text-[12.5px]">Client's request: “{round.request_note}”</p> : null}
        {candidates.length ? (
          <fieldset>
            <legend className="text-[12.5px] font-medium">Files to send</legend>
            <p className="mt-1 text-[11px] text-muted-foreground">Selected files become visible to the client.</p>
            <ul className="mt-2 space-y-1">
              {candidates.map((file) => (
                <li key={file.id}>
                  <label className="flex min-h-[40px] items-center gap-3 text-[12.5px]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-foreground"
                      checked={selected.includes(file.id)}
                      onChange={(e) => setSelected((prev) => (e.target.checked ? [...prev, file.id] : prev.filter((id) => id !== file.id)))}
                    />
                    {file.file_name}
                    <span className="text-[11px] text-muted-foreground">{file.visible_to_client ? "visible" : "internal"}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ) : (
          <p className="text-[12px] text-muted-foreground">Upload proofs on the Files tab first.</p>
        )}
        <div>
          <label htmlFor="artwork-note" className="block text-[12.5px] font-medium">
            Note to the client <span className="text-[11px] font-normal text-muted-foreground">optional</span>
          </label>
          <TextArea id="artwork-note" value={note} onChange={(e) => setNote(e.target.value)} className="mt-2 min-h-[80px]" maxLength={2000} />
        </div>
        <ErrorNotice error={cmd.error?.command === "request_artwork_approval" ? cmd.error : null} />
        <Button onClick={send} disabled={!selected.length} pending={cmd.pending === "request_artwork_approval"}>
          Send for approval
        </Button>
      </div>
    </Panel>
  );
}

function Revisions() {
  const { view } = useProject();
  const { revision } = view;
  return (
    <Panel title="Revision rounds" id="revisions">
      <dl className="grid grid-cols-2 gap-x-4 px-4 py-2">
        <KeyValue label="Included">{String(revision.allowance)}</KeyValue>
        <KeyValue label="Used">{`${revision.used} (${revision.remaining} left)`}</KeyValue>
      </dl>
      {view.rounds.length ? (
        <ol className="divide-y divide-border border-t border-border">
          {view.rounds.map((r) => (
            <li key={r.id} className="px-4 py-3 text-[12.5px]">
              <p>
                Round {r.number} · {r.status.replace(/_/g, " ")}
                {r.included === false ? <span className="ml-1 text-[#B98A2F]">extra (client accepted the charge)</span> : null}
              </p>
              {r.request_note ? <p className="mt-1 text-[11.5px] text-muted-foreground">“{r.request_note}”</p> : null}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="border-t border-border px-4 py-4">
        <CommandAction command="set_revision_allowance" label="Change included rounds" />
      </div>
    </Panel>
  );
}
