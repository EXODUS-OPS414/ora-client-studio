import { cn } from "@/lib/utils";

const STAGES = ["Purpose", "Direction", "Contact", "Review"];

export function IntakeProgress({ stage, onJump, maxReached }) {
  const current = STAGES[stage - 1] ?? STAGES[0];
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[10px] uppercase tracking-[0.22em] text-foreground">
          0{stage} / 04 · {current}
        </p>
        <p className="hidden text-[9.5px] uppercase tracking-[0.2em] text-muted-foreground sm:block">
          {STAGES.join(" · ")}
        </p>
      </div>

      <div className="mt-3 flex gap-1.5" role="list">
        {STAGES.map((label, index) => {
          const number = index + 1;
          const active = number === stage;
          const reachable = number <= maxReached;
          return (
            <button
              key={label}
              type="button"
              role="listitem"
              disabled={!reachable}
              onClick={() => reachable && onJump(number)}
              aria-current={active ? "step" : undefined}
              aria-label={`Step ${number} of 4 — ${label}`}
              className={cn(
                "h-[3px] flex-1 transition-colors",
                active ? "bg-foreground" : reachable ? "bg-foreground/40 hover:bg-foreground/70" : "bg-border",
                reachable ? "cursor-pointer" : "cursor-default",
              )}
            />
          );
        })}
      </div>
    </div>
  );
}