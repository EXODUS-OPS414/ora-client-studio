import { cn } from "@/lib/utils";

const SEGMENTS = [
  { key: "completed", label: "Completed", className: "bg-foreground" },
  { key: "in_production", label: "In production", className: "bg-[#B98A2F]" },
  { key: "in_studio", label: "In studio", className: "bg-muted-foreground/40" },
];

export function StageTrack({ counts, showLegend = false }) {
  const total = counts?.total || 0;
  const other = Math.max(
    0,
    total - SEGMENTS.reduce((sum, segment) => sum + (Number(counts?.[segment.key]) || 0), 0),
  );

  return (
    <div>
      <div className="flex h-1.5 w-full overflow-hidden bg-border" aria-hidden="true">
        {SEGMENTS.map((segment) => {
          const value = Number(counts?.[segment.key]) || 0;
          if (!value || !total) return null;
          return (
            <span key={segment.key} className={cn("h-full", segment.className)} style={{ width: `${(value / total) * 100}%` }} />
          );
        })}
        {other ? <span className="h-full bg-border" style={{ width: `${(other / total) * 100}%` }} /> : null}
      </div>
      {showLegend ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground">
          {SEGMENTS.map((segment) => (
            <span key={segment.key} className="inline-flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5", segment.className)} aria-hidden="true" />
              {segment.label} {Number(counts?.[segment.key]) || 0}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}