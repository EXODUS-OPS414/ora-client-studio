import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMoney, quoteTotals } from "@/lib/workflow-model";
import { deleteQuoteDraft, saveQuoteDraft } from "@/lib/workflow-fns";
import { useDraft } from "@/lib/useDraft";
import { describeError } from "@/lib/useCommand";
import { Field, TextArea, TextInput } from "@/components/intake/fields";
import { Button, Empty, ErrorNotice, KeyValue, Panel, todayInput } from "@/components/workflow/ui";
import { CommandAction, draftKey, useProject } from "@/components/studio/project/context";

const STATUS_COPY = {
  draft: "Draft — not visible to the client",
  sent: "Sent — awaiting the client",
  accepted: "Accepted by the client",
  changes_requested: "Client asked for changes",
  declined: "Declined by the client",
  withdrawn: "Withdrawn",
  superseded: "Replaced by a later version",
};

export function QuotesTab() {
  const { view } = useProject();
  const draft = view.quotes.find((q) => q.status === "draft");
  const canEdit = ["scope_review", "quote_issued"].includes(view.project.status);
  return (
    <div className="space-y-5">
      {canEdit ? <QuoteBuilder key={draft?.id ?? "new"} draft={draft} /> : null}
      {!canEdit && !view.quotes.length ? (
        <Panel title="Quotes">
          <Empty>
            Quotes are prepared during scope review. {view.project.status === "inquiry_received" ? "Complete the inquiry review first (Overview → Actions)." : ""}
          </Empty>
        </Panel>
      ) : null}
      {view.quotes
        .filter((q) => q.status !== "draft")
        .map((quote) => (
          <QuoteCard key={quote.id} quote={quote} />
        ))}
    </div>
  );
}

function QuoteCard({ quote }) {
  return (
    <Panel title={`Quote v${quote.version}`} id={`quote-${quote.id}`} action={<span className="text-[11px] text-muted-foreground">{STATUS_COPY[quote.status] ?? quote.status}</span>}>
      <QuoteLines quote={quote} />
      <dl className="grid gap-x-6 border-t border-border px-4 py-2 sm:grid-cols-3">
        <KeyValue label="Sent">{quote.sent_at ? `${formatDateTime(quote.sent_at)} by ${quote.sent_by || "studio"}` : ""}</KeyValue>
        <KeyValue label="Valid until">{quote.valid_until ? formatDate(quote.valid_until) : ""}</KeyValue>
        <KeyValue label="Lead time">{quote.lead_time}</KeyValue>
        {quote.responded_at ? (
          <KeyValue label="Client response">
            {formatDateTime(quote.responded_at)}: {quote.response?.replace(/_/g, " ")}
            {quote.response_note ? <span className="block text-muted-foreground">“{quote.response_note}”</span> : null}
          </KeyValue>
        ) : null}
        <KeyValue label="Internal cost">{quote.internal_cost ? formatMoney(quote.internal_cost, quote.currency) : ""}</KeyValue>
        <KeyValue label="Internal notes">{quote.internal_notes}</KeyValue>
      </dl>
      {quote.status === "sent" ? (
        <div className="border-t border-border px-4 py-4">
          <CommandAction command="withdraw_quote" keySuffix={quote.id} hidden={{ quote_id: quote.id }} hint="Use this to pull a quote back. To revise, build a new version above; sending it replaces this one." />
        </div>
      ) : null}
    </Panel>
  );
}

export function QuoteLines({ quote }) {
  const currency = quote.currency || "USD";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-[12.5px]">
        <thead>
          <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
            <th className="px-4 py-2 font-normal">Item</th>
            <th className="px-4 py-2 text-right font-normal">Qty</th>
            <th className="px-4 py-2 text-right font-normal">Unit</th>
            <th className="px-4 py-2 text-right font-normal">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(quote.line_items ?? []).map((line, index) => (
            <tr key={index} className="border-b border-border last:border-b-0">
              <td className="px-4 py-2">{line.description}</td>
              <td className="px-4 py-2 text-right tabular-nums">{line.quantity}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.unit_price, currency)}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatMoney(line.amount, currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="text-[12.5px]">
          {[
            ["Subtotal", quote.subtotal],
            ...(quote.discount ? [["Discount", -quote.discount]] : []),
            ...(quote.shipping ? [["Shipping", quote.shipping]] : []),
            ...(quote.tax ? [["Tax", quote.tax]] : []),
          ].map(([label, value]) => (
            <tr key={label}>
              <td colSpan={3} className="px-4 py-1 text-right text-muted-foreground">
                {label}
              </td>
              <td className="px-4 py-1 text-right tabular-nums">{formatMoney(value, currency)}</td>
            </tr>
          ))}
          <tr className="border-t border-border">
            <td colSpan={3} className="px-4 py-2 text-right font-medium">
              Total
            </td>
            <td className="px-4 py-2 text-right font-medium tabular-nums">{formatMoney(quote.total, currency)}</td>
          </tr>
          {quote.deposit_amount ? (
            <tr>
              <td colSpan={3} className="px-4 pb-3 text-right text-muted-foreground">
                Deposit ({quote.deposit_percent}%)
              </td>
              <td className="px-4 pb-3 text-right tabular-nums">{formatMoney(quote.deposit_amount, currency)}</td>
            </tr>
          ) : null}
        </tfoot>
      </table>
    </div>
  );
}

const emptyLine = () => ({ description: "", quantity: "", unit_price: "" });

function initialForm(draft, view) {
  if (draft) {
    return {
      currency: draft.currency || "USD",
      line_items: (draft.line_items ?? []).map((l) => ({ description: l.description, quantity: String(l.quantity ?? ""), unit_price: String(l.unit_price ?? "") })),
      discount: String(draft.discount ?? ""),
      shipping: String(draft.shipping ?? ""),
      tax: String(draft.tax ?? ""),
      deposit_percent: String(draft.deposit_percent ?? "50"),
      valid_until: draft.valid_until || todayInput(14),
      lead_time: draft.lead_time || "",
      terms: draft.terms || "",
      client_message: draft.client_message || "",
      internal_notes: draft.internal_notes || "",
      internal_cost: String(draft.internal_cost ?? ""),
    };
  }
  const previous = view.quotes.find((q) => q.status !== "draft");
  const lines = previous
    ? previous.line_items.map((l) => ({ description: l.description, quantity: String(l.quantity), unit_price: String(l.unit_price) }))
    : view.items.length
      ? view.items.map((item) => ({ description: item.garment_category, quantity: "", unit_price: "" }))
      : [emptyLine()];
  return {
    currency: previous?.currency || "USD",
    line_items: lines,
    discount: "",
    shipping: "",
    tax: "",
    deposit_percent: String(previous?.deposit_percent ?? "50"),
    valid_until: todayInput(14),
    lead_time: previous?.lead_time || "",
    terms: previous?.terms || "",
    client_message: "",
    internal_notes: "",
    internal_cost: "",
  };
}

const num = (value) => (value === "" || value === undefined || value === null ? undefined : Number(value));

function QuoteBuilder({ draft }) {
  const { view, user, cmd, reload } = useProject();
  const base = initialForm(draft, view);
  const [form, setForm, clearDraft, restored] = useDraft(draftKey(user, view.project, `quote:${draft?.id ?? "new"}`), base);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setLine = (index, key, value) => setForm((prev) => ({ ...prev, line_items: prev.line_items.map((l, i) => (i === index ? { ...l, [key]: value } : l)) }));
  const lines = form.line_items.filter((l) => l.description.trim());
  const totals = quoteTotals({
    line_items: lines.map((l) => ({ quantity: num(l.quantity) ?? 0, unit_price: num(l.unit_price) ?? 0 })),
    discount: num(form.discount),
    shipping: num(form.shipping),
    tax: num(form.tax),
    deposit_percent: num(form.deposit_percent),
  });
  const nextVersion = draft?.version ?? view.quotes.reduce((max, q) => Math.max(max, q.version || 0), 0) + 1;

  const save = async () => {
    if (saving) return null;
    setSaving(true);
    setError(null);
    try {
      const result = await saveQuoteDraft({
        data: {
          project_id: view.project.id,
          quote_id: draft?.id || "",
          currency: form.currency,
          line_items: lines.map((l) => ({ description: l.description.trim(), quantity: num(l.quantity) ?? 0, unit_price: num(l.unit_price) ?? 0 })),
          discount: num(form.discount),
          shipping: num(form.shipping),
          tax: num(form.tax),
          deposit_percent: num(form.deposit_percent),
          valid_until: form.valid_until,
          lead_time: form.lead_time,
          terms: form.terms,
          client_message: form.client_message,
          internal_notes: form.internal_notes,
          internal_cost: num(form.internal_cost),
        },
      });
      if (!result.ok) {
        setError(result);
        return null;
      }
      return result.quote;
    } catch (err) {
      setError(describeError(err));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const saveOnly = async () => {
    const quote = await save();
    if (quote) {
      toast.success(`Draft v${quote.version} saved. The client cannot see drafts.`);
      clearDraft(form);
      await reload();
    }
  };

  const send = async () => {
    const quote = await save();
    if (!quote) return;
    const result = await cmd.run("send_quote", { quote_id: quote.id }, { success: `Quote v${quote.version} sent to ${view.project.client_email}.` });
    if (result.ok) {
      clearDraft(form);
      setConfirmSend(false);
    } else {
      await reload();
    }
  };

  const discard = async () => {
    if (draft) {
      try {
        await deleteQuoteDraft({ data: { quote_id: draft.id } });
      } catch (err) {
        setError(describeError(err));
        return;
      }
    }
    clearDraft(initialForm(null, view));
    toast.success("Draft discarded.");
    await reload();
  };

  const canSend = lines.length > 0 && totals.total > 0 && form.valid_until >= todayInput(0);

  return (
    <Panel title={draft ? `Draft quote v${draft.version}` : `New quote v${nextVersion}`} id="quote-builder" action={<span className="text-[11px] text-muted-foreground">Drafts are never shown to the client</span>}>
      <div className="space-y-5 px-4 py-4">
        {restored ? <p className="text-[11px] text-muted-foreground">Restored your unsaved changes.</p> : null}
        <fieldset>
          <legend className="text-[12.5px] font-medium">Line items</legend>
          <div className="mt-2 space-y-2">
            {form.line_items.map((line, index) => (
              <div key={index} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_90px_120px_110px_auto] sm:items-center">
                <TextInput aria-label={`Item ${index + 1} description`} placeholder="Description" value={line.description} onChange={(e) => setLine(index, "description", e.target.value)} className="col-span-2 sm:col-span-1" maxLength={300} />
                <TextInput aria-label={`Item ${index + 1} quantity`} placeholder="Qty" inputMode="decimal" type="number" min="0" value={line.quantity} onChange={(e) => setLine(index, "quantity", e.target.value)} />
                <TextInput aria-label={`Item ${index + 1} unit price`} placeholder="Unit price" inputMode="decimal" type="number" min="0" step="0.01" value={line.unit_price} onChange={(e) => setLine(index, "unit_price", e.target.value)} />
                <p className="text-right text-[12.5px] tabular-nums text-muted-foreground" aria-label={`Item ${index + 1} amount`}>
                  {formatMoney((num(line.quantity) ?? 0) * (num(line.unit_price) ?? 0), form.currency)}
                </p>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, line_items: prev.line_items.filter((_, i) => i !== index) }))}
                  aria-label={`Remove item ${index + 1}`}
                  className="flex h-11 w-11 items-center justify-center border border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
            <Button variant="secondary" onClick={() => setForm((prev) => ({ ...prev, line_items: [...prev.line_items, emptyLine()] }))}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add line
            </Button>
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="q-currency" label="Currency" optionalLabel="">
            <select id="q-currency" value={form.currency} onChange={set("currency")} className="min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
              {["USD", "CAD", "EUR", "GBP"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          {[
            ["discount", "Discount"],
            ["shipping", "Shipping"],
            ["tax", "Tax"],
            ["deposit_percent", "Deposit %"],
            ["internal_cost", "Internal cost (never shown)"],
          ].map(([key, label]) => (
            <Field key={key} id={`q-${key}`} label={label}>
              <TextInput id={`q-${key}`} type="number" min="0" step="0.01" inputMode="decimal" value={form[key]} onChange={set(key)} />
            </Field>
          ))}
          <Field id="q-valid" label="Valid until" required>
            <TextInput id="q-valid" type="date" min={todayInput(0)} value={form.valid_until} onChange={set("valid_until")} />
          </Field>
        </div>
        <Field id="q-lead" label="Lead time">
          <TextInput id="q-lead" value={form.lead_time} onChange={set("lead_time")} maxLength={200} placeholder="e.g. 3–4 weeks after artwork approval" />
        </Field>
        <Field id="q-message" label="Message to the client" hint="Shown with the quote and in the email.">
          <TextArea id="q-message" value={form.client_message} onChange={set("client_message")} maxLength={2000} />
        </Field>
        <Field id="q-terms" label="Terms">
          <TextArea id="q-terms" value={form.terms} onChange={set("terms")} maxLength={4000} />
        </Field>
        <Field id="q-internal" label="Internal notes" hint="Never shown to the client.">
          <TextArea id="q-internal" value={form.internal_notes} onChange={set("internal_notes")} maxLength={4000} className="min-h-[72px]" />
        </Field>

        <div className="border border-border p-3 text-[13px]" aria-live="polite">
          Total <strong className="tabular-nums">{formatMoney(totals.total, form.currency)}</strong>
          {totals.deposit_amount ? <span className="text-muted-foreground"> · deposit {formatMoney(totals.deposit_amount, form.currency)}</span> : null}
        </div>

        <ErrorNotice error={error ?? (cmd.error?.command === "send_quote" ? cmd.error : null)} onReload={reload} onRetry={confirmSend ? send : saveOnly} />

        {confirmSend ? (
          <div className="border border-foreground p-3">
            <p className="text-[12.5px]">
              Send quote v{nextVersion} for {formatMoney(totals.total, form.currency)} to {view.project.client_email}? The client is emailed and can accept or ask for changes.
              {view.quotes.some((q) => q.status === "sent") ? " The quote they have now is replaced." : ""}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={send} pending={saving || cmd.pending === "send_quote"}>
                Send to client
              </Button>
              <Button variant="secondary" onClick={() => setConfirmSend(false)}>
                Not yet
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={saveOnly} pending={saving}>
              Save draft
            </Button>
            <Button onClick={() => setConfirmSend(true)} disabled={!canSend || !view.allowed.includes("send_quote")}>
              Review and send…
            </Button>
            {draft ? (
              <Button variant="quiet" onClick={discard}>
                Discard draft
              </Button>
            ) : null}
          </div>
        )}
        {!canSend ? <p className="text-[11px] text-muted-foreground">To send: at least one priced line, a total above zero, and a valid-until date from today.</p> : null}
      </div>
    </Panel>
  );
}
