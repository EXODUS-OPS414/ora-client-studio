import { Chip, OptionTile, Question, TextField, pad2 } from "@/components/landing/primitives";
import { DEVELOPMENT_COPY, DEVELOPMENT_GOALS, EVALUATIONS, QUANTITY_BANDS } from "@/features/intake/content";

/**
 * The sample and development pathway: what to develop, what to evaluate, and what comes next.
 * The anticipated production quantity is optional — development is quoted on its own scope.
 */
export function DevelopmentQuestions({ draft, errors, onChange, onToggleEvaluation, start = 1 }) {
  // The sample count only means something when a sample is actually being asked for.
  const asksSampleCount = draft.sample_first === true || draft.project_type === "sample_development";
  let step = start;
  const goalNumber = pad2(step);
  step += 1;
  const evaluateNumber = pad2(step);
  step += 1;
  const sampleNumber = asksSampleCount ? pad2(step) : "";
  if (asksSampleCount) step += 1;
  const futureNumber = pad2(step);

  return (
    <div className="space-y-10 border-t border-ora-line pt-10">
      <div className="max-w-[62ch]">
        <p className="text-[11.5px] uppercase tracking-ora-wide text-ora-champagne">{DEVELOPMENT_COPY.eyebrow}</p>
        <p className="mt-3 text-[15px] font-light leading-relaxed text-ora-text/90">{DEVELOPMENT_COPY.body}</p>
      </div>

      <Question
        id="q-development_goal"
        number={goalNumber}
        legend="What would you like to develop?"
        error={errors.development_goal}
      >
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {DEVELOPMENT_GOALS.map((goal) => (
            <OptionTile
              key={goal.value}
              name="development_goal"
              value={goal.value}
              label={goal.label}
              checked={draft.development_goal === goal.value}
              onChange={() => onChange({ development_goal: goal.value })}
            />
          ))}
        </div>
      </Question>

      <Question
        id="q-development_evaluate"
        number={evaluateNumber}
        legend="What are you hoping to evaluate?"
        hint="Select all that apply — skip if you're not sure yet."
      >
        <div className="flex flex-wrap gap-2">
          {EVALUATIONS.map((item) => (
            <Chip
              key={item.value}
              name="development_evaluate"
              value={item.value}
              checked={draft.development_evaluate.includes(item.value)}
              onChange={() => onToggleEvaluation(item.value)}
            >
              {item.label}
            </Chip>
          ))}
        </div>
      </Question>

      {asksSampleCount ? (
        <Question
          id="q-sample_quantity"
          number={sampleNumber}
          legend="How many samples do you need?"
          hint="Optional. One is the usual starting point."
          error={errors.sample_quantity}
        >
          <TextField
            id="q-sample_quantity"
            className="max-w-[220px]"
            label="Samples"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="e.g. 1"
            value={draft.sample_quantity}
            onChange={(event) => onChange({ sample_quantity: event.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
          />
        </Question>
      ) : null}

      <Question
        id="q-development_future_quantity"
        number={futureNumber}
        legend="Anticipated production quantity later on?"
        hint="Optional. An estimate is enough, and nothing is committed now."
      >
        <div className="flex flex-wrap gap-2">
          {QUANTITY_BANDS.map((band) => (
            <Chip
              key={band.value}
              type="radio"
              name="development_future_quantity"
              value={band.value}
              checked={draft.development_future_quantity === band.value}
              onChange={() =>
                onChange({
                  development_future_quantity: draft.development_future_quantity === band.value ? "" : band.value,
                })
              }
            >
              {band.label}
            </Chip>
          ))}
        </div>
      </Question>
    </div>
  );
}