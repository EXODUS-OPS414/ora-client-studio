import { INVOLVEMENT, PURPOSES } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

export function StagePurpose({ draft, update, error }) {
  return (
    <div>
      <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight tracking-[-0.01em]">
        What are we bringing to life?
      </h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
        Choose the closest fit. Nothing here is final — the studio will confirm everything with you.
      </p>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {PURPOSES.map((option) => {
          const active = draft.purpose === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => update({ purpose: option.value })}
              className={cn(
                "min-h-[68px] border px-4 py-3 text-left transition-colors",
                active
                  ? "border-foreground bg-background"
                  : "border-border bg-card hover:border-foreground/40 hover:bg-background/60",
              )}
            >
              <span className="block text-[13.5px] font-medium leading-snug">{option.label}</span>
              <span className="mt-1 block text-[11.5px] leading-snug text-muted-foreground">{option.note}</span>
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-[12px] text-destructive">
          {error}
        </p>
      ) : null}

      <fieldset className="mt-8">
        <legend className="label-eyebrow">How involved would you like us to be?</legend>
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
                  "min-h-[40px] border px-3 text-[12.5px] transition-colors",
                  active
                    ? "border-foreground bg-foreground text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground",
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