import { cn } from "@/lib/utils";
import { QUALIFICATION_LABEL } from "@/features/intake/qualification";

// Quiet studio-side colour coding: the recommendation, never the production status.
const TONE = {
  ready_for_quote_review: "border-success/50 text-success",
  clarification_required: "border-amber-600/50 text-amber-700",
  consultation_recommended: "border-purple-500/50 text-purple-700",
  development_opportunity: "border-blue-500/50 text-blue-700",
  method_review_required: "border-amber-600/50 text-amber-700",
  reorder_review: "border-border text-muted-foreground",
  studio_exception_review: "border-amber-600/50 text-amber-700",
  outside_standard_scope: "border-destructive/50 text-destructive",
};

export function QualificationBadge({ value, className }) {
  if (!value) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em]",
        TONE[value] ?? "border-border text-muted-foreground",
        className,
      )}
    >
      {QUALIFICATION_LABEL[value] ?? value}
    </span>
  );
}