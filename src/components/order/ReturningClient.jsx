import { useState } from "react";
import { Loader2, RotateCcw, ArrowRight } from "lucide-react";

export function ReturningClient({ lastOrder, onReorder, busy }) {
  const [dismissed, setDismissed] = useState(false);
  if (!lastOrder || dismissed) return null;

  const total = (lastOrder.size_run ?? []).reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);

  return (
    <div className="mb-6 border border-foreground bg-card p-5">
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Welcome back</p>
      <p className="mt-2 font-display text-[24px] leading-tight">
        Same order as last time, {lastOrder.first_name}?
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
        {(lastOrder.garments ?? []).join(", ") || "Previous order"} · {lastOrder.quantity_range || "quantity on file"}
        {total ? ` · ${total} pieces sized` : ""}
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onReorder}
          disabled={busy}
          className="inline-flex min-h-[48px] items-center justify-center gap-3 bg-foreground px-5 text-[12px] uppercase tracking-[0.16em] text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
          Place it again
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-border px-5 text-[12px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
        >
          Something new
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}