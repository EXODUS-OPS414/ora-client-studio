import { Chip, Question, TextField, pad2 } from "@/components/landing/primitives";
import { LOW_VOLUME_REASONS, PRODUCTION_GUIDELINE_NOTE, QUANTITY_BANDS, SMALL_ORDER_COPY } from "@/features/intake/content";
import { isBelowGuideline, isCrossingGuideline } from "@/features/intake/schema";

/**
 * Quantity bands, an optional exact count, the sample-first route and the low-volume follow-up.
 * A band and a sample request are answers to different questions, so neither clears the other:
 * the count a client gives is never thrown away because they also want a sample.
 */
export function QuantityQuestion({ draft, errors, settings, onChange, start = 1 }) {
  const below = isBelowGuideline(draft, settings);
  const crossing = isCrossingGuideline(draft, settings);
  return (
    <div className="space-y-10">
      <Question
        id="q-quantity_band"
        number={pad2(start)}
        legend="How many pieces are you considering?"
        hint="An estimate is perfect — we settle the exact count with you."
        error={errors.quantity_band}
      >
        <div className="flex flex-wrap gap-2">
          {QUANTITY_BANDS.map((band) => (
            <Chip
              key={band.value}
              type="radio"
              name="quantity_band"
              value={band.value}
              checked={draft.quantity_band === band.value}
              onChange={() => onChange({ quantity_band: band.value, quantity_exact: "" })}
            >
              {band.label}
            </Chip>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <TextField
            id="q-quantity_exact"
            className="max-w-[220px]"
            label="Or the exact number"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="e.g. 36"
            value={draft.quantity_exact}
            onChange={(event) =>
              onChange({
                quantity_exact: event.target.value.replace(/[^\d,]/g, "").slice(0, 7),
                quantity_band: "",
                quantity_undecided: false,
              })
            }
          />
          <div className="pb-1">
            <Chip
              type="checkbox"
              name="sample_first"
              value="sample_first"
              checked={!!draft.sample_first}
              onChange={() => onChange({ sample_first: !draft.sample_first })}
            >
              I need a sample or prototype first
            </Chip>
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