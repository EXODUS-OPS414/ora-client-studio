import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Chip, Question, TextField, pad2 } from "@/components/landing/primitives";
import { LOW_VOLUME_REASONS, PRODUCTION_GUIDELINE_NOTE, QUANTITY_BANDS, SMALL_ORDER_COPY } from "@/features/intake/content";
import { isBelowGuideline, isCrossingGuideline } from "@/features/intake/schema";

const RANGES = QUANTITY_BANDS.filter((band) => band.value !== "still_determining");
const STILL_DETERMINING = QUANTITY_BANDS.find((band) => band.value === "still_determining");

/** An understated row for the answers that aren't a number: no tile, just the quiet selection mark. */
function QuietChoice({ type = "radio", name, checked, onChange, children }) {
  return (
    <label className="group flex min-h-[44px] w-fit cursor-pointer items-center gap-2.5">
      <input type={type} name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-[16px] w-[16px] shrink-0 items-center justify-center border border-ora-line-strong transition-colors peer-checked:border-ora-champagne peer-checked:bg-ora-champagne peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ora-focus",
          type === "radio" ? "rounded-full" : "rounded-none",
        )}
      >
        {checked ? (
          <span
            className={cn("block bg-ora-on-champagne", type === "radio" ? "h-1.5 w-1.5 rounded-full" : "h-2 w-2")}
          />
        ) : null}
      </span>
      <span className="text-[13.5px] text-ora-muted transition-colors peer-checked:text-ora-text">{children}</span>
    </label>
  );
}

/**
 * Quantity bands, an optional exact count, the sample-first route and the low-volume follow-up.
 * A band and a sample request are answers to different questions, so neither clears the other:
 * the count a client gives is never thrown away because they also want a sample.
 */
export function QuantityQuestion({ draft, errors, settings, onChange, start = 1 }) {
  const below = isBelowGuideline(draft, settings);
  const crossing = isCrossingGuideline(draft, settings);
  const [openExact, setOpenExact] = useState(false);
  // A saved count or a validation error opens the field; otherwise it stays behind one quiet control.
  const exactOpen = openExact || !!draft.quantity_exact || !!errors.quantity_exact;

  return (
    <div className="space-y-10">
      <Question
        id="q-quantity_band"
        number={pad2(start)}
        legend="How many pieces do you need?"
        hint="An estimate is fine."
        error={errors.quantity_band}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {RANGES.map((band) => (
            <Chip
              key={band.value}
              type="radio"
              name="quantity_band"
              value={band.value}
              className="w-full justify-center"
              checked={draft.quantity_band === band.value}
              onChange={() => onChange({ quantity_band: band.value, quantity_exact: "" })}
            >
              {band.label}
            </Chip>
          ))}
        </div>

        <div className="mt-3 space-y-0.5">
          {STILL_DETERMINING ? (
            <QuietChoice
              name="quantity_band"
              checked={draft.quantity_band === STILL_DETERMINING.value}
              onChange={() => onChange({ quantity_band: STILL_DETERMINING.value, quantity_exact: "" })}
            >
              {STILL_DETERMINING.label}
            </QuietChoice>
          ) : null}
          <QuietChoice
            type="checkbox"
            name="sample_first"
            checked={!!draft.sample_first}
            onChange={() => onChange({ sample_first: !draft.sample_first })}
          >
            I need a sample or prototype first
          </QuietChoice>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => setOpenExact((value) => !value)}
            aria-expanded={exactOpen}
            aria-controls="q-quantity_exact-panel"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-[12.5px] uppercase tracking-ora-label text-ora-champagne transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
          >
            {exactOpen ? (
              <Minus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            ) : (
              <Plus aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            )}
            Enter exact quantity
          </button>

          <div
            id="q-quantity_exact-panel"
            inert={!exactOpen}
            className={cn(
              "grid transition-[grid-template-rows] duration-200 ease-ora",
              exactOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="overflow-hidden">
              <div className="pt-2.5">
                <TextField
                  id="q-quantity_exact"
                  className="max-w-[220px]"
                  label="Exact number of pieces"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  placeholder="e.g. 36"
                  value={draft.quantity_exact}
                  error={errors.quantity_exact}
                  onChange={(event) =>
                    onChange({
                      quantity_exact: event.target.value.replace(/[^\d,]/g, "").slice(0, 7),
                      quantity_band: "",
                      quantity_undecided: false,
                    })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {crossing ? (
          <p className="mt-4 max-w-[62ch] text-[13px] font-light leading-relaxed text-ora-text/90">
            That range may sit below the usual minimum for this work. Add the exact number if you know it — the
            studio will confirm before anything is quoted.
          </p>
        ) : null}

        <p className="mt-4 max-w-[62ch] text-[12.5px] font-light leading-relaxed text-ora-muted">{PRODUCTION_GUIDELINE_NOTE}</p>
      </Question>

      {below ? (
        <Question
          id="q-low_volume_reason"
          number={pad2(start + 1)}
          legend="Tell us a little more about this request."
          error={errors.low_volume_reason}
        >
          <div className="flex flex-wrap gap-2">
            {LOW_VOLUME_REASONS.map((reason) => (
              <Chip
                key={reason.value}
                type="radio"
                name="low_volume_reason"
                value={reason.value}
                checked={draft.low_volume_reason === reason.value}
                onChange={() => onChange({ low_volume_reason: reason.value })}
              >
                {reason.label}
              </Chip>
            ))}
          </div>
          {draft.low_volume_reason === "personal_one_time" ? (
            <p className="mt-4 max-w-[62ch] text-[13px] font-light leading-relaxed text-ora-text/90">{SMALL_ORDER_COPY}</p>
          ) : null}
          {draft.low_volume_reason ? (
            <p className="mt-4 max-w-[62ch] text-[12.5px] font-light leading-relaxed text-ora-muted">
              Every request is reviewed individually. Nothing is decided until you and the studio have spoken.
            </p>
          ) : null}
        </Question>
      ) : null}
    </div>
  );
}