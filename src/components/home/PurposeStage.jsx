import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { INVOLVEMENT, PURPOSES } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

export function PurposeStage() {
  const [purpose, setPurpose] = useState("");
  const [involvement, setInvolvement] = useState("");

  return (
    <div className="border border-border bg-card p-6 sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <p className="label-eyebrow">Step 1 of 4</p>
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">No account needed</p>
      </div>
      <h2 className="mt-4 font-display text-[28px] leading-tight tracking-[-0.01em] sm:text-[32px]">
        What are we bringing to life?
      </h2>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {PURPOSES.map((option) => {
          const active = purpose === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => setPurpose(option.value)}
              className={cn(
                "min-h-[64px] border px-3.5 py-3 text-left transition-colors",
                active
                  ? "border-foreground bg-background"
                  : "border-border bg-card hover:border-foreground/40 hover:bg-background/60",
              )}
            >
              <span className="block text-[13px] font-medium leading-snug text-foreground">{option.label}</span>
              <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{option.note}</span>
            </button>
          );
        })}
      </div>

      <fieldset className="mt-6">
        <legend className="label-eyebrow">How involved would you like us to be?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {INVOLVEMENT.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={involvement === option.value}
              onClick={() => setInvolvement(option.value)}
              className={cn(
                "min-h-[40px] border px-3 text-[12px] transition-colors",
                involvement === option.value
                  ? "border-foreground bg-foreground text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Link
        to="/begin"
        search={{ purpose: purpose || undefined, involvement: involvement || undefined }}
        className="mt-7 flex min-h-[52px] w-full items-center justify-between gap-3 bg-foreground px-5 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        Continue to project details
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        Your answers are saved as a draft on this device as you go. Nothing is submitted until you review it.
      </p>
    </div>
  );
}