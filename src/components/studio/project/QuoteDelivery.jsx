// The delivery line in the quote builder: what the project's method means for this quote, and the
// one acknowledgement the studio owes when delivery isn't charged on it.
import { deliveryNotice } from "@/components/studio/project/delivery";
import { cn } from "@/lib/utils";

export function QuoteDelivery({ method, shipping, acknowledged, onAcknowledge }) {
  const notice = deliveryNotice({ method, shipping });
  return (
    <div
      className={cn("border p-3 text-[12.5px] leading-relaxed", notice.tone === "settled" ? "border-border" : "border-foreground/40")}
      aria-live="polite"
    >
      <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">Delivery</p>
      <p className="mt-1">{notice.text}</p>
      {notice.needsAcknowledgment ? (
        <label className="mt-2 flex min-h-[40px] items-start gap-3 text-[12.5px]">
          <input
            type="checkbox"
            checked={acknowledged === true}
            onChange={(event) => onAcknowledge(event.target.checked)}
            className="mt-1 h-4 w-4 accent-foreground"
          />
          <span>{notice.acknowledgment}</span>
        </label>
      ) : null}
    </div>
  );
}