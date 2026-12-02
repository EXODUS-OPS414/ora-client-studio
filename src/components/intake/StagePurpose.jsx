import { ArrowUpRight } from "lucide-react";
import { INVOLVEMENT, PURPOSES } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

export function StagePurpose({ draft, update, error }) {
  return (
    <div>
      <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.6rem)] leading-[1.02] tracking-[-0.02em]">
        What are we creating?
      </h2>
      <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
        Start with what you know. We'll guide the rest.
      </p>

      <ul className="mt-7 border-t border-border">
        {PURPOSES.map((option) => {
          const active = draft.purpose === option.value;
          return (
            <li key={option.value} className="border-b border-border">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => update({ purpose: option.value })}
                className={cn(
                  "group flex min-h-[62px] w-full items-center justify-between gap-6 py-3.5 text-left transition-colors",
                  active ? "bg-background" : "hover:bg-background/60",
                )}
              >
                <span className="pl-0.5">
                  <span className="block text-[14.5px] leading-snug text-foreground">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {option.note}
                  </span>
                </span>
                <ArrowUpRight
                  className={cn(
                    "mr-0.5 h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>
      {error ? (
        <p role="alert" className="mt-3 text-[12px] text-destructive">
          {error}
        </p>
      ) : null}

      <fieldset className="mt-8">
        <legend className="text-[9.5px] uppercase tracking-[0.22em] text-muted-foreground">
          How involved would you like us to be?
        </legend>
        <p className="mt-1.5 text-[11.5px] text-muted-foreground">Optional. It helps us prepare the right conversation.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {INVOLVEMENT.map((option) => {
            const active = draft.involvement === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => update({ involvement: active ? "" : option.value })}
                className={cn(
                  "min-h-[40px] border px-3 text-[12px] transition-colors",
                  active
                    ? "border-foreground bg-foreground text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}