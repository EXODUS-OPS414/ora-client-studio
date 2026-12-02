import { cn } from "@/lib/utils";

const STAGES = ["Purpose", "Direction", "Contact", "Review"];

export function IntakeProgress({ stage, onJump, maxReached }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {STAGES.map((label, index) => {
        const number = index + 1;
        const active = number === stage;
        const reachable = number <= maxReached;
        return (
          <li key={label} className="flex items-center gap-4">
            <button
              type="button"
              disabled={!reachable}
              onClick={() => reachable && onJump(number)}
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex min-h-[32px] items-center gap-2 text-[11px] uppercase tracking-[0.18em] transition-colors",
                active ? "text-foreground" : reachable ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground/50",
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center border text-[10px] tabular-nums",
                  active ? "border-foreground bg-foreground text-primary-foreground" : "border-border",
                )}
              >
                {number}
              </span>
              {label}
            </button>
            {number < STAGES.length ? <span aria-hidden="true" className="hidden h-px w-6 bg-border sm:block" /> : null}
          </li>
        );
      })}
    </ol>
  );
}