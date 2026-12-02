import { STATUS_LABEL } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

const GREEN = ["quote_accepted", "payment_satisfied", "delivery", "completed"];
const RED = ["cancelled"];
const GREY = ["on_hold"];
const AMBER = ["quote_issued", "client_approval", "quality_inspection"];

function dotClass(status) {
  if (GREEN.includes(status)) return "bg-success";
  if (RED.includes(status)) return "bg-destructive";
  if (GREY.includes(status)) return "bg-muted-foreground/50";
  if (AMBER.includes(status)) return "bg-[#B98A2F]";
  return "bg-foreground";
}

export function StatusBadge({ status, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 border border-border bg-card px-2.5 py-1 text-[11px] uppercase tracking-[0.1em] text-foreground",
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5", dotClass(status))} aria-hidden="true" />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}