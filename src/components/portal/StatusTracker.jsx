import { CLIENT_MILESTONES } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

export function StatusTracker({ status }) {
  const currentIndex = CLIENT_MILESTONES.findIndex((milestone) => milestone.statuses.includes(status));
  const held = ["on_hold", "cancelled"].includes(status);

  return (
    <ol className="grid gap-2 sm:grid-cols-6">
      {CLIENT_MILESTONES.map((milestone, index) => {
        const done = currentIndex >= 0 && index < currentIndex;
        const active = currentIndex === index && !held;
        return (
          <li key={milestone.key} className="flex flex-col gap-2">
            <span
              className={cn(
                "h-0.5 w-full",
                done || active ? "bg-foreground" : "bg-border",
              )}
              aria-hidden="true"
            />
            <span
              className={cn(
                "text-[11px] leading-snug",
                active ? "text-foreground" : done ? "text-muted-foreground" : "text-muted-foreground/60",
              )}
            >
              {milestone.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}