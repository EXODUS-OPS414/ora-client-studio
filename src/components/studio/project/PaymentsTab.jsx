// Money for one project: what was agreed, what was received, what is owed, the terms and the
// internal costs. Every figure comes from the ledger (ProjectPayment) and the accepted quote; the
// project's cached totals are only for lists. Costs and margin never reach the client view.
import { COST_CATEGORIES, PAYMENT_METHODS, formatMoney } from "@/lib/finance-model";
import { formatDate, formatDateTime } from "@/lib/format";
import { Empty, KeyValue, Panel } from "@/components/workflow/ui";
import { CommandAction, useProject } from "@/components/studio/project/context";

const STATUS_TEXT = {
  not_due: "Nothing due yet (no accepted quote)",
  deposit_due: "Deposit due",
  deposit_paid: "Deposit received; balance due before release",
  paid_in_full: "Paid in full",
  on_terms: "On approved credit terms",
  overpaid: "Overpaid: refund or credit the difference",
  refunded: "Refunded",
};

const KIND_LABEL = { payment: "Payment", refund: "Refund", credit: "Credit" };

export function PaymentsTab() {
  const { view } = useProject();
  const { project, finance: f, profit, policy } = view;
  const entries = [...(view.payments ?? [])].sort((a, b) => String(b.received_at || b.created_date).localeCompare(String(a.received_at || a.created_date)));
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <Panel title="Balance" id="balance">
          {f ? (
            <>
              <dl className="grid gap-x-6 px-4 py-2 sm:grid-cols-3">
                <KeyValue label="Quoted">{f.quoted_total ? formatMoney(f.quoted_total) : "—"}</KeyValue>
                <KeyValue label="Approved">{f.approved_total ? formatMoney(f.approved_total) : "Not yet accepted"}</KeyValue>
                <KeyValue label="Terms">{f.terms_label}</KeyValue>
                <KeyValue label="Deposit required">{f.approved_total ? formatMoney(f.deposit_required) : "—"}</KeyValue>
                <KeyValue label="Received (net)">{formatMoney(f.net_paid)}</KeyValue>
                <KeyValue label="Credits">{f.credited ? formatMoney(f.credited) : "—"}</KeyValue>
                <KeyValue label="Refunded">{f.refunded ? formatMoney(f.refunded) : "—"}</KeyValue>
                <KeyValue label="Balance due">
                  <span className={f.balance_due > 0 ? "font-medium" : ""}>{formatMoney(f.balance_due)}</span>
                </KeyValue>
                {f.invoice_due_date ? (
                  <KeyValue label="Invoice due">
                    <span className={f.overdue ? "text-destructive" : ""}>
                      {formatDate(f.invoice_due_date)}
                      {f.overdue ? " · overdue" : ""}
                    </span>
                  </KeyValue>
                ) : null}
                {f.overpaid_by ? <KeyValue label="Overpaid by">{formatMoney(f.overpaid_by)}</KeyValue> : null}
              </dl>
              <div className="border-t border-border px-4 py-3 text-[12.5px]">
                <p>{STATUS_TEXT[f.status] ?? f.status}</p>
                <p className="mt-1 text-[11.5px] text-muted-foreground">
                  Production {f.production_allowed ? "may start" : "is blocked until the deposit is in"} · Shipping, pickup and completion{" "}
                  {f.release_allowed ? "are allowed" : "are blocked until the balance is paid"}.
                </p>
              </div>
            </>
          ) : (
            <Empty>No quote has been accepted yet.</Empty>
          )}
          <div className="space-y-3 border-t border-border px-4 py-4">
            <CommandAction command="record_payment" variant="primary" />
            <CommandAction command="record_credit" />
            <CommandAction command="record_refund" />
          </div>
        </Panel>

        <Panel title={`Ledger (${entries.length})`} id="ledger">
          {entries.length ? (
            <ul className="divide-y divide-border">
              {entries.map((entry) => (
                <li key={entry.id} id={`payment-${entry.id}`} className="space-y-2 px-4 py-3 scroll-mt-24">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className={`text-[13.5px] ${entry.status === "voided" ? "text-muted-foreground line-through" : ""}`}>
                      {KIND_LABEL[entry.kind] ?? entry.kind} · {entry.kind === "refund" ? "−" : ""}
                      {formatMoney(entry.amount)}
                      {entry.method ? ` · ${PAYMENT_METHODS[entry.method] ?? entry.method}` : ""}
                    </p>
                    <span className="text-[11px] text-muted-foreground">{entry.received_at ? formatDate(entry.received_at) : formatDateTime(entry.created_date)}</span>
                  </div>
                  <p className="text-[11.5px] text-muted-foreground">
                    {entry.reference ? `Ref ${entry.reference} · ` : ""}
                    Recorded by {entry.recorded_by || "studio"}
                    {entry.provider && entry.provider !== "manual" ? ` · via ${entry.provider}` : ""}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                  {entry.status === "voided" ? (
                    <p className="text-[11.5px] text-muted-foreground">
                      Voided {formatDateTime(entry.voided_at)} by {entry.voided_by}: {entry.void_reason}
                    </p>
                  ) : (
                    <CommandAction command="void_payment" keySuffix={entry.id} hidden={{ payment_id: entry.id }} label="Void this entry" />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing recorded yet. Record each payment as it arrives, with its reference.</Empty>
          )}
        </Panel>
      </div>

      <div className="space-y-5">
        <Panel title="Payment terms" id="terms">
          <div className="space-y-3 px-4 py-4">
            <p className="text-[12.5px]">{f?.terms_label ?? "Set on the quote"}</p>
            {project.terms_reason ? <p className="text-[11.5px] text-muted-foreground">Reason: {project.terms_reason}</p> : null}
            {project.terms_approved_by ? (
              <p className="text-[11.5px] text-muted-foreground">
                Approved by {project.terms_approved_by} on {formatDate(project.terms_approved_at)}
              </p>
            ) : null}
            <p className="text-[11px] text-muted-foreground">
              Standard: {policy?.default_deposit_percent ?? 50}% deposit, balance before shipping or pickup. Net terms {policy?.net_terms_enabled ? "need approval per project" : "are switched off in settings"}.
            </p>
            <CommandAction command="set_payment_terms" />
          </div>
        </Panel>

        <Panel title="Profitability (internal)" id="profit">
          {profit ? (
            <>
              <dl className="grid grid-cols-2 gap-x-6 px-4 py-2">
                <KeyValue label="Revenue">{formatMoney(profit.revenue)}</KeyValue>
                <KeyValue label="Costs">{formatMoney(profit.total_cost)}</KeyValue>
                <KeyValue label="Gross profit">{profit.costs_recorded ? formatMoney(profit.gross_profit) : "Incomplete"}</KeyValue>
                <KeyValue label="Margin">
                  <span className={profit.below_target ? "text-destructive" : ""}>
                    {profit.gross_margin === null ? (profit.costs_recorded ? "—" : "Incomplete") : `${profit.gross_margin}%`} (target {profit.target_margin}%)
                  </span>
                </KeyValue>
              </dl>
              {profit.costs_recorded ? null : (
                <p className="border-t border-border px-4 py-2 text-[11.5px] text-muted-foreground">No costs recorded yet, so profit and margin are incomplete. Record costs below.</p>
              )}
              <ul className="border-t border-border px-4 py-3 text-[11.5px] text-muted-foreground">
                {Object.entries(profit.costs).map(([key, amount]) => (
                  <li key={key} className="flex justify-between py-0.5">
                    <span>{COST_CATEGORIES[key] ?? key}</span>
                    <span>{amount ? formatMoney(amount) : "—"}</span>
                  </li>
                ))}
              </ul>
              {profit.below_target ? (
                <div className="space-y-2 border-t border-border px-4 py-3">
                  <p className="text-[12px]">{profit.exception_reason ? `Explained: ${profit.exception_reason}` : "Below target with no explanation recorded."}</p>
                  <CommandAction command="set_margin_exception" label={profit.exception_reason ? "Change explanation" : "Explain the margin"} />
                </div>
              ) : null}
            </>
          ) : null}
        </Panel>

        <Panel title={`Costs (${view.costs?.length ?? 0})`} id="costs">
          {view.costs?.length ? (
            <ul className="divide-y divide-border">
              {view.costs.map((cost) => (
                <li key={cost.id} className="space-y-1 px-4 py-3">
                  <p className="flex justify-between gap-2 text-[12.5px]">
                    <span>{cost.description}</span>
                    <span>{formatMoney(cost.amount)}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {COST_CATEGORIES[cost.category] ?? cost.category}
                    {cost.incurred_at ? ` · ${formatDate(cost.incurred_at)}` : ""}
                  </p>
                  <CommandAction command="remove_cost" keySuffix={cost.id} hidden={{ cost_id: cost.id }} label="Remove" />
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No costs recorded. Supplier order costs on the Production tab count too.</Empty>
          )}
          <div className="border-t border-border px-4 py-4">
            <CommandAction command="record_cost" />
          </div>
        </Panel>
      </div>
    </div>
  );
}
