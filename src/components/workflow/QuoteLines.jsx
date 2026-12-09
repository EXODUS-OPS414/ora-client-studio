// An itemized quote as a table, for the studio and the client alike.
import { formatMoney } from "@/lib/workflow-model";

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
              <td className="px-4 py-2 text-right tabular-nums">{line.pricing === "fixed" ? "Package" : formatMoney(line.unit_price, currency)}</td>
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
                {quote.payment_terms === "full_upfront" ? "Due before production (paid in full)" : `Deposit to start (${quote.deposit_percent}%)`}
              </td>
              <td className="px-4 pb-3 text-right tabular-nums">{formatMoney(quote.deposit_amount, currency)}</td>
            </tr>
          ) : null}
        </tfoot>
      </table>
    </div>
  );
}
