// The timeline's filter bar: three toggles the studio can combine. Each shows how many entries it
// would bring back, so an empty view is visible before it is chosen.
import { cn } from "@/lib/utils";
import { TIMELINE_FILTERS, timelineFilterCount } from "@/lib/communication-timeline";

export function TimelineFilters({ items, active, onChange }) {
  const toggle = (key) => onChange(active.includes(key) ? active.filter((item) => item !== key) : [...active, key]);

  return (
    <div role="group" aria-label="Filter the communication timeline" className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
      {TIMELINE_FILTERS.map((filter) => {
        const on = active.includes(filter.key);
        return (
          <button
            key={filter.key}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(filter.key)}
            className={cn(
              "min-h-[32px] border px-2.5 text-[11.5px] transition-colors",
              on
                ? "border-foreground bg-foreground text-primary-foreground"
                : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {filter.label} <span className="tabular-nums">{timelineFilterCount(items, filter.key)}</span>
          </button>
        );
      })}
      {active.length ? (
        <button
          type="button"
          onClick={() => onChange([])}
          className="min-h-[32px] px-1 text-[11.5px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Show all
        </button>
      ) : null}
    </div>
  );
}