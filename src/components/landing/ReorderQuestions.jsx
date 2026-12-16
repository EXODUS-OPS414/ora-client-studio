import { Chip, Question, TextField, pad2 } from "@/components/landing/primitives";
import { QUANTITY_BANDS, REORDER_CHANGES } from "@/features/intake/content";

/** The reorder pathway: what we need to retrieve the approved specification and reprice it. */
export function ReorderQuestions({ draft, errors, onChange, onToggleChange, start = 2 }) {
  return (
    <div className="space-y-10">
      <Question
        id="q-reorder_reference"
        number={pad2(start)}
        legend="Your previous project"
        hint="If you have the reference, we'll pull it up. If not, the studio will find it for you."
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="q-reorder_reference"
            label="Previous project reference"
            optional
            placeholder="e.g. ORA-2025-0042"
            autoComplete="off"
            value={draft.reorder_reference}
            onChange={(event) => onChange({ reorder_reference: event.target.value })}
          />
          <TextField
            id="q-reorder_prior_email"
            label="Email used on that order"
            optional
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Only if it has changed"
            hint="Leave blank to use the email you give us in the last step."
            value={draft.reorder_prior_email}
            onChange={(event) => onChange({ reorder_prior_email: event.target.value })}
          />
        </div>
      </Question>

      <Question
        id="q-quantity_band"
        number={pad2(start + 1)}
        legend="How many pieces this time?"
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
        <TextField
          id="q-quantity_exact"
          className="mt-4 max-w-[220px]"
          label="Or the exact number"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          placeholder="e.g. 36"
          value={draft.quantity_exact}
          onChange={(event) =>
            onChange({ quantity_exact: event.target.value.replace(/[^\d,]/g, "").slice(0, 7), quantity_band: "" })
          }
        />
      </Question>

      <Question
        id="q-reorder_changes"
        number={pad2(start + 2)}
        legend="Is anything changing?"
        error={errors.reorder_changes}
      >
        <div className="flex flex-wrap gap-2">
          {REORDER_CHANGES.map((change) => (
            <Chip
              key={change.value}
              name="reorder_changes"
              value={change.value}
              checked={draft.reorder_changes.includes(change.value)}
              onChange={() => onToggleChange(change.value)}
            >
              {change.label}
            </Chip>
          ))}
        </div>
      </Question>
    </div>
  );
}