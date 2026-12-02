import { cn } from "@/lib/utils";

/**
 * Typographic wordmark standing in for the official ORA logo file.
 * Replace the inner markup with the approved logo asset when supplied —
 * do not redraw or distort the official mark.
 */
export function Wordmark({ className, tone = "dark" }) {
  const ink = tone === "light" ? "text-[#F2EBDD]" : "text-foreground";
  return (
    <span className={cn("flex items-baseline gap-3", className)}>
      <span className={cn("font-display text-[26px] leading-none tracking-[0.08em]", ink)}>ORA</span>
      <span
        className={cn(
          "hidden text-[9px] font-medium uppercase leading-[1.35] tracking-[0.3em] sm:block",
          tone === "light" ? "text-[#F2EBDD]/70" : "text-muted-foreground",
        )}
      >
        Collective
        <br />
        Studios
      </span>
    </span>
  );
}