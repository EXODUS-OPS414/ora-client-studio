import { Chip, Question, TextField } from "@/components/landing/primitives";
import { LOW_VOLUME_REASONS, PRODUCTION_GUIDELINE_NOTE, QUANTITY_BANDS, SMALL_ORDER_COPY } from "@/features/intake/content";
import { isBelowGuideline } from "@/features/intake/schema";

/** Quantity bands, an optional exact count, the sample-first route and the low-volume follow-up. */
export function QuantityQuestion({ draft, errors, settings, onChange }) {
  const below = isBelowGuideline(draft, settings);
  return (
    <div className="space-y-10">
      <Question
        id="q-quantity_band"
        number="04"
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
              checked={draft.quantity_band === band.value && !draft.sample_first}
              onChange={() => onChange({ quantity_band: band.value, quantity_exact: "", sample_first: false })}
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
                sample_first: false,
              })
            }
          />
          <div className="pb-1">
            <Chip
              type="checkbox"
              name="sample_first"
              value="sample_first"
              checked={!!draft.sample_first}
              onChange={() => onChange({ sample_first: !draft.sample_first, quantity_band: "", quantity_exact: "" })}
            >
              I need a sample or prototype first
            </Chip>
          </div>
        </div>

        <p className="mt-4 max-w-[62ch] text-[12.5px] font-light leading-relaxed text-ora-muted">{PRODUCTION_GUIDELINE_NOTE}</p>
      </Question>

      {below ? (
        <Question
          id="q-low_volume_reason"
          number="05"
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