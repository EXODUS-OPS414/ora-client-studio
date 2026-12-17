import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate, formatDateTime } from "@/lib/format";
import { formatMoney, quoteTotals } from "@/lib/workflow-model";
import { COST_CATEGORIES, COST_CATEGORY_KEYS, PAYMENT_TERMS, isNetTerms, projectedMargin, termsException } from "@/lib/finance-model";
import { deleteQuoteDraft, saveQuoteDraft } from "@/lib/workflow-fns";
import { useDraft } from "@/lib/useDraft";
import { describeError } from "@/lib/useCommand";
import { Field, TextArea, TextInput } from "@/components/intake/fields";
import { Button, Empty, ErrorNotice, KeyValue, Panel, todayInput } from "@/components/workflow/ui";
import { CommandAction, draftKey, useProject } from "@/components/studio/project/context";
import { QuoteLines } from "@/components/workflow/QuoteLines";
import { QuoteDelivery } from "@/components/studio/project/QuoteDelivery";
import { deliveryReady } from "@/components/studio/project/delivery";
import { listCatalog } from "@/lib/catalog-fns";
import { unitCostFor, unitPriceFor } from "@/lib/catalog";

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
        <KeyValue label="Payment terms">
          {PAYMENT_TERMS[quote.payment_terms ?? "deposit"]?.label}
          {quote.terms_reason ? <span className="block text-muted-foreground">Reason: {quote.terms_reason}</span> : null}
        </KeyValue>
        <KeyValue label="Estimated cost (internal)">{quote.internal_cost ? formatMoney(quote.internal_cost, quote.currency) : ""}</KeyValue>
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

const emptyLine = () => ({ description: "", quantity: "", pricing: "unit", unit_price: "", line_total: "" });
const lineFrom = (l) => ({
  description: l.description,
  quantity: String(l.quantity ?? ""),
  pricing: l.pricing === "fixed" ? "fixed" : "unit",
  unit_price: l.pricing === "fixed" ? "" : String(l.unit_price ?? ""),
  line_total: l.pricing === "fixed" ? String(l.line_total ?? l.amount ?? "") : "",
});
const costsFrom = (q) => Object.fromEntries(COST_CATEGORY_KEYS.map((k) => [k, q?.estimated_costs?.[k] !== undefined && q?.estimated_costs?.[k] !== null ? String(q.estimated_costs[k]) : ""]));
const termsFields = (q, policy) => ({
  payment_terms: q?.payment_terms || "deposit",
  deposit_mode: q?.deposit_mode || "percent",
  deposit_amount: q?.deposit_mode === "amount" ? String(q?.deposit_amount ?? "") : "",
  deposit_percent: String(q?.deposit_percent ?? policy?.default_deposit_percent ?? 50),
  terms_reason: q?.terms_reason || "",
  terms_approved: false,
  estimated_costs: costsFrom(q),
  margin_exception_reason: q?.margin_exception_reason || "",
});

function initialForm(draft, view) {
  if (draft) {
    return {
      currency: draft.currency || "USD",
      line_items: (draft.line_items ?? []).map(lineFrom),
      discount: String(draft.discount ?? ""),
      shipping: String(draft.shipping ?? ""),
      tax: String(draft.tax ?? ""),
      ...termsFields(draft, view.policy),
      terms_approved: draft.terms_approved === true,
      valid_until: draft.valid_until || todayInput(14),
      lead_time: draft.lead_time || "",
      terms: draft.terms || "",
      client_message: draft.client_message || "",
      internal_notes: draft.internal_notes || "",
    };
  }
  const previous = view.quotes.find((q) => q.status !== "draft");
  const lines = previous
    ? previous.line_items.map(lineFrom)
    : view.items.length
      ? view.items.map((item) => ({ ...emptyLine(), description: item.garment_category, quantity: view.project.quantity_exact ? String(view.project.quantity_exact) : "" }))
      : [emptyLine()];
  return {
    currency: previous?.currency || "USD",
    line_items: lines,
    discount: "",
    shipping: "",
    tax: "",
    ...termsFields(previous, view.policy),
    valid_until: todayInput(14),
    lead_time: previous?.lead_time || "",
    terms: previous?.terms || "",
    client_message: "",
    internal_notes: "",
  };
}

const num = (value) => (value === "" || value === undefined || value === null ? undefined : Number(value));

// What the picked garments cost the studio, so the quote's margin fills itself in.
function garmentsCost(costs, lineItems) {
  const linked = lineItems.filter((line) => line.catalog_id);
  if (!linked.length) return costs;
  const total = linked.reduce((sum, line) => sum + (Number(line.catalog_cost) || 0) * (Number(line.quantity) || 0), 0);
  return { ...costs, garments: String(Math.round(total * 100) / 100) };
}

function QuoteBuilder({ draft }) {
  const { view, user, cmd, reload } = useProject();
  const base = initialForm(draft, view);
  const [form, setForm, clearDraft, restored] = useDraft(draftKey(user, view.project, `quote:${draft?.id ?? "new"}`), base);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [deliveryAck, setDeliveryAck] = useState(false);
  const [garments, setGarments] = useState([]);
  const loadCatalog = useServerFn(listCatalog);
  useEffect(() => {
    loadCatalog()
      .then((rows) => setGarments(rows.filter((garment) => garment.status === "approved")))
      .catch(() => setGarments([]));
  }, [loadCatalog]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const garmentById = (id) => garments.find((garment) => garment.id === id);
  // A line taken from the catalogue keeps its price and blank cost in step with its quantity.
  const withCatalogPrice = (line) => {
    if (!line.catalog_id) return line;
    const garment = garmentById(line.catalog_id);
    if (!garment) return line;
    const price = unitPriceFor(garment, num(line.quantity));
    const cost = unitCostFor(garment, num(line.quantity));
    return { ...line, unit_price: price === null ? line.unit_price : String(price), catalog_cost: cost ?? line.catalog_cost };
  };
  const setLine = (index, key, value) =>
    setForm((prev) => {
      const line_items = prev.line_items.map((l, i) => (i === index ? withCatalogPrice({ ...l, [key]: value }) : l));
      return { ...prev, line_items, estimated_costs: garmentsCost(prev.estimated_costs, line_items) };
    });
  const pickGarment = (index, id) =>
    setForm((prev) => {
      const garment = garmentById(id);
      const line_items = prev.line_items.map((line, i) => {
        if (i !== index) return line;
        if (!garment) return { ...line, catalog_id: "", catalog_cost: undefined };
        const described = line.description?.trim() ? line.description : garment.description || garment.name;
        return withCatalogPrice({ ...line, catalog_id: id, description: described, pricing: "unit" });
      });
      return { ...prev, line_items, estimated_costs: garmentsCost(prev.estimated_costs, line_items) };
    });
  const lines = form.line_items.filter((l) => l.description.trim());
  const lineInput = (l) =>
    l.pricing === "fixed"
      ? { description: l.description.trim(), quantity: num(l.quantity) ?? 0, pricing: "fixed", line_total: num(l.line_total) ?? 0 }
      : { description: l.description.trim(), quantity: num(l.quantity) ?? 0, pricing: "unit", unit_price: num(l.unit_price) ?? 0 };
  const estimated = Object.fromEntries(COST_CATEGORY_KEYS.map((k) => [k, num(form.estimated_costs?.[k])]).filter(([, v]) => v !== undefined));
  const termsInput = {
    payment_terms: form.payment_terms,
    deposit_mode: form.payment_terms === "deposit" ? form.deposit_mode : "percent",
    deposit_amount: form.payment_terms === "deposit" && form.deposit_mode === "amount" ? num(form.deposit_amount) : undefined,
    deposit_percent: form.payment_terms === "deposit" && form.deposit_mode !== "amount" ? num(form.deposit_percent) : undefined,
    terms_reason: form.terms_reason,
    terms_approved: isNetTerms(form.payment_terms) ? form.terms_approved === true : false,
  };
  const totals = quoteTotals(
    { line_items: lines.map(lineInput), discount: num(form.discount), shipping: num(form.shipping), tax: num(form.tax), ...termsInput },
    view.policy,
  );
  const exception = termsException({ ...termsInput, ...totals }, view.policy);
  const projected = projectedMargin(totals.total, num(form.tax), estimated, view.policy);
  const setCost = (key) => (event) => setForm((prev) => ({ ...prev, estimated_costs: { ...(prev.estimated_costs ?? {}), [key]: event.target.value } }));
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
          line_items: lines.map(lineInput),
          discount: num(form.discount),
          shipping: num(form.shipping),
          tax: num(form.tax),
          ...termsInput,
          estimated_costs: estimated,
          margin_exception_reason: form.margin_exception_reason,
          valid_until: form.valid_until,
          lead_time: form.lead_time,
          terms: form.terms,
          client_message: form.client_message,
          internal_notes: form.internal_notes,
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

  const termsReady = (!exception || form.terms_reason.trim()) && (!isNetTerms(form.payment_terms) || form.terms_approved === true);
  const marginReady = !projected.below_target || form.margin_exception_reason.trim().length > 0;
  // Delivery is settled before the client approves a price: charged on the quote, or the studio
  // states in so many words that it is included or quoted separately.
  const deliveryMethod = view.project.fulfilment_method || "undecided";
  const shippingAmount = num(form.shipping) ?? 0;
  const deliveryOk = deliveryReady({ method: deliveryMethod, shipping: shippingAmount, acknowledged: deliveryAck });
  const canSend = lines.length > 0 && totals.total > 0 && form.valid_until >= todayInput(0) && termsReady && marginReady && deliveryOk;

  return (
    <Panel title={draft ? `Draft quote v${draft.version}` : `New quote v${nextVersion}`} id="quote-builder" action={<span className="text-[11px] text-muted-foreground">Drafts are never shown to the client</span>}>
      <div className="space-y-5 px-4 py-4">
        {restored ? <p className="text-[11px] text-muted-foreground">Restored your unsaved changes.</p> : null}
        <fieldset>
          <legend className="text-[12.5px] font-medium">Line items</legend>
          <div className="mt-2 space-y-2">
            {form.line_items.map((line, index) => (
              <div key={index} className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_80px_130px_120px_100px_auto] sm:items-center">
                <div className="col-span-2 space-y-1 sm:col-span-1">
                  <select
                    aria-label={`Item ${index + 1} garment from the catalogue`}
                    value={line.catalog_id ?? ""}
                    onChange={(e) => pickGarment(index, e.target.value)}
                    className="min-h-[36px] w-full border border-border bg-card px-2 text-[12px]"
                  >
                    <option value="">Choose a garment…</option>
                    {garments.map((garment) => (
                      <option key={garment.id} value={garment.id}>
                        {garment.name}
                      </option>
                    ))}
                  </select>
                  <TextInput aria-label={`Item ${index + 1} description`} placeholder="Description" value={line.description} onChange={(e) => setLine(index, "description", e.target.value)} maxLength={300} />
                </div>
                <TextInput aria-label={`Item ${index + 1} quantity`} placeholder="Qty" inputMode="numeric" type="number" min="0" value={line.quantity} onChange={(e) => setLine(index, "quantity", e.target.value)} />
                <select
                  aria-label={`Item ${index + 1} pricing`}
                  value={line.pricing || "unit"}
                  onChange={(e) => setLine(index, "pricing", e.target.value)}
                  className="min-h-[48px] border border-border bg-card px-2 text-[13px]"
                >
                  <option value="unit">Per piece</option>
                  <option value="fixed">Package price</option>
                </select>
                {line.pricing === "fixed" ? (
                  <TextInput aria-label={`Item ${index + 1} package total`} placeholder="Package total" inputMode="decimal" type="number" min="0" step="0.01" value={line.line_total} onChange={(e) => setLine(index, "line_total", e.target.value)} />
                ) : (
                  <TextInput aria-label={`Item ${index + 1} unit price`} placeholder="Unit price" inputMode="decimal" type="number" min="0" step="0.01" value={line.unit_price} onChange={(e) => setLine(index, "unit_price", e.target.value)} />
                )}
                <p className="text-right text-[12.5px] tabular-nums text-muted-foreground" aria-label={`Item ${index + 1} amount`}>
                  {formatMoney(line.pricing === "fixed" ? (num(line.line_total) ?? 0) : (num(line.quantity) ?? 0) * (num(line.unit_price) ?? 0), form.currency)}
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
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {garments.length
                ? "Pick a garment from the catalogue and its description, per-piece price for that quantity and blank cost fill in. Change the quantity and the price follows."
                : "Add the garments you already use under Garments, and quotes will fill themselves in from them."}
            </p>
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
          ].map(([key, label]) => (
            <Field key={key} id={`q-${key}`} label={label}>
              <TextInput id={`q-${key}`} type="number" min="0" step="0.01" inputMode="decimal" value={form[key]} onChange={set(key)} />
            </Field>
          ))}
          <Field id="q-valid" label="Valid until" required>
            <TextInput id="q-valid" type="date" min={todayInput(0)} value={form.valid_until} onChange={set("valid_until")} />
          </Field>
        </div>

        <QuoteDelivery method={deliveryMethod} shipping={shippingAmount} acknowledged={deliveryAck} onAcknowledge={setDeliveryAck} />
        <fieldset className="space-y-3 border border-border p-3" id="quote-terms">
          <legend className="px-1 text-[12.5px] font-medium">Payment terms</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="q-pterms" label="Terms" optionalLabel="">
              <select id="q-pterms" value={form.payment_terms} onChange={set("payment_terms")} className="min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
                {Object.entries(PAYMENT_TERMS)
                  .filter(([key]) => view.policy?.net_terms_enabled || !isNetTerms(key) || form.payment_terms === key)
                  .map(([key, t]) => (
                    <option key={key} value={key}>
                      {t.label}
                    </option>
                  ))}
              </select>
            </Field>
            {form.payment_terms === "deposit" ? (
              <>
                <Field id="q-dmode" label="Deposit as" optionalLabel="">
                  <select id="q-dmode" value={form.deposit_mode} onChange={set("deposit_mode")} className="min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
                    <option value="percent">Percentage</option>
                    <option value="amount">Fixed amount</option>
                  </select>
                </Field>
                {form.deposit_mode === "amount" ? (
                  <Field id="q-damount" label="Deposit amount">
                    <TextInput id="q-damount" type="number" min="0" step="0.01" inputMode="decimal" value={form.deposit_amount} onChange={set("deposit_amount")} />
                  </Field>
                ) : (
                  <Field id="q-dpercent" label="Deposit %" hint={`Standard ${view.policy?.default_deposit_percent ?? 50}%`}>
                    <TextInput id="q-dpercent" type="number" min="0" max="100" step="1" inputMode="decimal" value={form.deposit_percent} onChange={set("deposit_percent")} />
                  </Field>
                )}
              </>
            ) : null}
          </div>
          {exception ? (
            <Field id="q-treason" label="Reason for these terms" required hint="Required for anything other than the standard deposit. Kept in the audit history; not shown to the client.">
              <TextArea id="q-treason" value={form.terms_reason} onChange={set("terms_reason")} maxLength={1000} className="min-h-[64px]" />
            </Field>
          ) : null}
          {isNetTerms(form.payment_terms) ? (
            <label className="flex min-h-[40px] items-start gap-3 text-[12.5px]">
              <input type="checkbox" checked={form.terms_approved === true} onChange={(e) => setForm((prev) => ({ ...prev, terms_approved: e.target.checked }))} className="mt-1 h-4 w-4 accent-foreground" />
              <span>
                I approve {PAYMENT_TERMS[form.payment_terms].short} credit terms for this client.
                <span className="block text-[11px] text-muted-foreground">The order may ship before payment; the invoice falls due {PAYMENT_TERMS[form.payment_terms].days} days after delivery.</span>
              </span>
            </label>
          ) : null}
        </fieldset>

        <fieldset className="space-y-3 border border-border p-3" id="quote-costs">
          <legend className="px-1 text-[12.5px] font-medium">Estimated costs (internal, never shown to the client)</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {COST_CATEGORY_KEYS.map((key) => (
              <Field key={key} id={`q-cost-${key}`} label={COST_CATEGORIES[key]}>
                <TextInput id={`q-cost-${key}`} type="number" min="0" step="0.01" inputMode="decimal" value={form.estimated_costs?.[key] ?? ""} onChange={setCost(key)} />
              </Field>
            ))}
          </div>
          <p className={`text-[12px] ${projected.below_target ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
            {projected.margin === null
              ? `Add estimated costs to see the projected margin (target ${projected.target}%).`
              : `Projected gross profit ${formatMoney(projected.profit, form.currency)} · margin ${projected.margin}% (target ${projected.target}%)${projected.below_target ? " — below target" : ""}.`}
          </p>
          {projected.below_target ? (
            <Field id="q-mreason" label="Why this quote is below target" required hint="Required to send. Internal: recorded in the project's history, never shown to the client.">
              <TextArea id="q-mreason" value={form.margin_exception_reason} onChange={set("margin_exception_reason")} maxLength={1000} className="min-h-[64px]" />
            </Field>
          ) : null}
        </fieldset>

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
          <span className="text-muted-foreground">
            {" · "}
            {form.payment_terms === "full_upfront"
              ? "paid in full before production"
              : isNetTerms(form.payment_terms)
                ? `${PAYMENT_TERMS[form.payment_terms].short}, nothing up front`
                : `deposit ${formatMoney(totals.deposit_amount, form.currency)} (${totals.deposit_percent}%), balance ${formatMoney(Math.max(0, totals.total - totals.deposit_amount), form.currency)} before release`}
          </span>
        </div>

        <ErrorNotice error={error ?? (cmd.error?.command === "send_quote" ? cmd.error : null)} onReload={reload} onRetry={confirmSend ? send : saveOnly} />

        {confirmSend ? (
          <div className="border border-foreground p-3">
            <p className="text-[12.5px]">
              Send quote v{nextVersion} for {formatMoney(totals.total, form.currency)} to {view.project.client_email}? The client is emailed and can accept or ask for changes.
              {shippingAmount > 0
                ? ` Delivery of ${formatMoney(shippingAmount, form.currency)} is included.`
                : deliveryMethod === "pickup"
                  ? " Local pickup, with no delivery charge."
                  : deliveryMethod === "shipping"
                    ? " Delivery is included in the prices above."
                    : " Delivery is quoted separately."}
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
        {!canSend ? <p className="text-[11px] text-muted-foreground">To send: at least one priced line, a total above zero, a valid-until date from today{exception ? ", a reason for the payment terms" : ""}{isNetTerms(form.payment_terms) ? " and your approval of the credit terms" : ""}{projected.below_target ? ", and why the margin is below target" : ""}{deliveryOk ? "" : ", and how delivery is handled"}.</p> : null}
      </div>
    </Panel>
  );
}