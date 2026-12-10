import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { INVOLVEMENT, PURPOSES } from "@/lib/intakeOptions";
import { cn } from "@/lib/utils";

export function PurposeStage() {
  const [purpose, setPurpose] = useState("");
  const [involvement, setInvolvement] = useState("");

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3">
        <p className="text-[10px] uppercase tracking-[0.22em] text-foreground">What are we creating?</p>
        <p className="text-[9.5px] uppercase tracking-[0.2em] text-muted-foreground">No account needed</p>
      </div>

      <ul className="mt-1">
        {PURPOSES.map((option) => {
          const active = purpose === option.value;
          return (
            <li key={option.value} className="border-b border-border">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setPurpose(active ? "" : option.value)}
                className={cn(
                  "group flex min-h-[58px] w-full items-center justify-between gap-6 py-3 text-left transition-colors",
                  active ? "text-foreground" : "text-foreground/85 hover:text-foreground",
                )}
              >
                <span>
                  <span className="block text-[14px] leading-snug">{option.label}</span>
                  <span className="mt-0.5 block text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {option.note}
                  </span>
                </span>
                <ArrowUpRight
                  className={cn(
                    "h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5",
                    active ? "text-foreground" : "text-muted-foreground",
                  )}
                  aria-hidden="true"
                />
              </button>
            </li>
          );
        })}
      </ul>

      <fieldset className="mt-7">
        <legend className="text-[9.5px] uppercase tracking-[0.22em] text-muted-foreground">
          How involved would you like us to be?
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {INVOLVEMENT.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={involvement === option.value}
              onClick={() => setInvolvement(involvement === option.value ? "" : option.value)}
              className={cn(
                "min-h-[40px] border px-3 text-[11.5px] transition-colors",
                involvement === option.value
                  ? "border-foreground bg-foreground text-primary-foreground"
                  : "border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>

      <Link
        to="/" hash="begin"
        search={{ purpose: purpose || undefined, involvement: involvement || undefined }}
        className="mt-8 inline-flex min-h-[52px] items-center gap-12 bg-foreground px-5 text-[10px] uppercase tracking-[0.2em] text-primary-foreground transition-opacity hover:opacity-90"
      >
        Continue
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}