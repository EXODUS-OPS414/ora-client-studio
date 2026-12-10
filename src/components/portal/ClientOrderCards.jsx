// The client's money and delivery at a glance: what is due and why, how the order reaches them
// (tracking or pickup), confirming it arrived, reporting a problem and ordering again. Everything
// comes from clientProjectView: no costs, margins, references or internal notes.
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { formatMoney } from "@/lib/finance-model";
import { formatDate, formatDateTime } from "@/lib/format";
import { useDraft } from "@/lib/useDraft";
import { TextArea } from "@/components/intake/fields";
import { Button, ErrorNotice, KeyValue, Panel } from "@/components/workflow/ui";
import { ReorderButton } from "@/components/workflow/ReorderButton";

const KIND = { payment: "Payment received", refund: "Refund", credit: "Credit applied" };
const ISSUE_CATEGORIES = [
  ["missing_items", "Something is missing"],
  ["wrong_items", "Wrong items or sizes"],
  ["quality", "Quality problem"],
  ["damage", "Arrived damaged"],
  ["delivery", "Delivery problem"],
  ["billing", "Billing question"],
  ["other", "Something else"],
];

export function PaymentCard({ view }) {
  const f = view.finance;
  if (!f?.approved_total) return null;
  return (
    <Panel title="Payment" id="payment">
      <div className="space-y-3 px-4 py-4">
        {f.headline ? <p className={`text-[14px] leading-relaxed ${f.due_now > 0 ? "font-medium" : ""}`}>{f.headline}</p> : null}
        <dl>
          <KeyValue label="Order total">{formatMoney(f.approved_total)}</KeyValue>
          <KeyValue label="Paid">{formatMoney(f.paid)}</KeyValue>
          {f.credited ? <KeyValue label="Credits">{formatMoney(f.credited)}</KeyValue> : null}
          <KeyValue label="Balance">{formatMoney(f.balance_due)}</KeyValue>
          <KeyValue label="Terms">{f.terms_label}</KeyValue>
        </dl>
        {f.due_now > 0 ? (
          <p className="text-[12px] text-muted-foreground">Pay using the invoice or payment link the studio sends you. Payments are confirmed here once received, usually within one business day.</p>
        ) : null}
        {view.payments?.length ? (
          <ul className="border-t border-border pt-3 text-[12px] text-muted-foreground">
            {view.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-0.5">
                <span>
                  {KIND[p.kind] ?? p.kind} · {formatDate(p.date)}
                  {p.method ? ` · ${p.method}` : ""}
                </span>
                <span className="tabular-nums">
                  {p.kind === "refund" ? "−" : ""}
                  {formatMoney(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Panel>
  );
}

export function DeliveryCard({ view, cmd, draftPrefix }) {
  const d = view.delivery ?? {};
  const f = view.fulfillment;
  const [note, setNote, clear] = useDraft(`${draftPrefix}:receipt`, { note: "" });
  const awaitingReceipt = f && ["shipped", "ready_for_pickup"].includes(f.status) && view.project.status === "delivery";
  if (!d.method && !f && !d.promised_date) return null;
  const confirm = async () => {
    const result = await cmd.run("confirm_receipt", { note: note.note.trim() }, { success: "Thank you. Your project is complete." });
    if (result.ok) clear({ note: "" });
  };
  return (
    <Panel title="Delivery" id="delivery">
      <div className="space-y-3 px-4 py-4">
        <dl>
          <KeyValue label="Method">{d.method === "pickup" ? "Local pickup" : d.method === "shipping" ? "Shipping" : "To be confirmed"}</KeyValue>
          {d.promised_date ? <KeyValue label="Expected by">{formatDate(d.promised_date)}</KeyValue> : d.requested_date ? <KeyValue label="You asked for">{formatDate(d.requested_date)}</KeyValue> : null}
          {d.ship_to?.line1 ? <KeyValue label="Shipping to">{[d.ship_to.name, d.ship_to.line1, d.ship_to.line2, [d.ship_to.city, d.ship_to.region, d.ship_to.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</KeyValue> : null}
          {f?.carrier ? (
            <KeyValue label="Tracking">
              {f.carrier} {f.tracking_number}
              {f.tracking_url ? (
                <a href={f.tracking_url} target="_blank" rel="noreferrer noopener" className="ml-2 inline-flex items-center gap-1 underline underline-offset-4">
                  Track <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              ) : null}
            </KeyValue>
          ) : null}
          {f?.pickup_start ? (
            <KeyValue label="Pickup">
              {formatDateTime(f.pickup_start)}
              {f.pickup_end ? ` – ${formatDateTime(f.pickup_end)}` : ""}
              <span className="block">{f.pickup_location}</span>
            </KeyValue>
          ) : null}
          {f?.delivered_at ? <KeyValue label="Delivered">{formatDateTime(f.delivered_at)}{f.confirmed_by === "you" ? " · confirmed by you" : ""}</KeyValue> : null}
        </dl>
        {awaitingReceipt ? (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-[13px]">{f.status === "shipped" ? "Has your order arrived?" : "Collected your order?"}</p>
            <label htmlFor="receipt-note" className="sr-only">
              Anything to add
            </label>
            <TextArea id="receipt-note" value={note.note} onChange={(e) => setNote({ note: e.target.value })} maxLength={1000} placeholder="Optional: anything to add" className="min-h-[64px]" />
            <ErrorNotice error={cmd.error?.command === "confirm_receipt" ? cmd.error : null} onRetry={confirm} />
            <Button onClick={confirm} pending={cmd.pending === "confirm_receipt"}>
              {f.status === "shipped" ? "Yes, it arrived" : "Yes, I collected it"}
            </Button>
            <p className="text-[11px] text-muted-foreground">Something wrong? Report it below instead.</p>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

export function IssuesCard({ view, cmd, draftPrefix }) {
  const [open, setOpen] = useState(false);
  const [form, setForm, clear] = useDraft(`${draftPrefix}:issue`, { category: "", description: "" });
  if (!view.can_report_issue && !view.issues?.length) return null;
  const submit = async (event) => {
    event.preventDefault();
    if (!form.category || form.description.trim().length < 5) return;
    const result = await cmd.run("report_issue", { category: form.category, description: form.description.trim() }, { success: "Reported. The studio will reply within one business day." });
    if (result.ok) {
      clear({ category: "", description: "" });
      setOpen(false);
    }
  };
  return (
    <Panel title="Problems with your order" id="issues">
      <div className="space-y-3 px-4 py-4">
        {view.issues?.length ? (
          <ul className="space-y-2">
            {view.issues.map((issue) => (
              <li key={issue.id} className="text-[12.5px]">
                <p>
                  {ISSUE_CATEGORIES.find(([k]) => k === issue.category)?.[1] ?? issue.category} · {issue.status === "open" ? "with the studio" : "resolved"}
                </p>
                <p className="text-muted-foreground">{issue.description}</p>
                {issue.resolution ? <p className="mt-1">Studio: {issue.resolution}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {view.can_report_issue ? (
          open ? (
            <form onSubmit={submit} className="space-y-3" noValidate>
              <label className="block text-[12.5px]">
                What is it about?
                <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} className="mt-1 min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
                  <option value="">Choose…</option>
                  {ISSUE_CATEGORIES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="issue-text" className="block text-[12.5px]">
                What happened?
              </label>
              <TextArea id="issue-text" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} maxLength={2000} className="min-h-[88px]" />
              <ErrorNotice error={cmd.error?.command === "report_issue" ? cmd.error : null} />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={!form.category || form.description.trim().length < 5} pending={cmd.pending === "report_issue"}>
                  Send to the studio
                </Button>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Report a problem
            </Button>
          )
        ) : null}
      </div>
    </Panel>
  );
}

export function ReorderCard({ view }) {
  if (!view.can_reorder) return null;
  return (
    <Panel title="Order again" id="reorder">
      <div className="px-4 py-4">
        <ReorderButton projectId={view.project.id} label="Reorder these items" />
      </div>
    </Panel>
  );
}
