import { cn } from "@/lib/utils";
import { groupByDay, timeLabel } from "@/components/booking/slotFormat";

// Available appointments, grouped by the visitor's own day. Each button is a time in their timezone
// with the studio's time underneath, so the choice is never ambiguous.
export function SlotPicker({ slots, value, onChange, timeZone, studioTimeZone, duration }) {
  const groups = groupByDay(slots, timeZone);
  if (!groups.length) {
    return (
      <p className="border border-border bg-card px-4 py-5 text-[13px] text-muted-foreground">
        No times are open in the next few weeks. Reply to the studio's message and we will find one with you.
      </p>
    );
  }
  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.day}>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{group.day}</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.slots.map((slot) => {
              const selected = slot.start === value;
              return (
                <button
                  key={slot.start}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChange(slot.start)}
                  className={cn(
                    "min-h-[56px] border px-3 py-2 text-left transition-colors",
                    selected ? "border-foreground bg-foreground text-primary-foreground" : "border-border bg-card hover:border-foreground",
                  )}
                >
                  <span className="block text-[13.5px]">{timeLabel(slot.start, timeZone)}</span>
                  <span className={cn("block text-[11px]", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {timeLabel(slot.start, studioTimeZone)} studio · {duration} min
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}