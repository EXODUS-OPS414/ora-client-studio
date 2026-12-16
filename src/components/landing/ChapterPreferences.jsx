import { Chip, OptionTile, Question, TextArea, TextField, pad2 } from "@/components/landing/primitives";
import { UploadDrop } from "@/components/landing/UploadDrop";
import { DEADLINE_KINDS, DESIGN_COUNTS, FULFILMENT_OPTIONS, PROCESS_STAGES, SERVICES } from "@/features/intake/content";
import { asksFulfilment, asksGarments, asksStage } from "@/features/intake/schema";

/** Chapter II: where the project stands, what ORA should handle, files, timing and delivery. */
export function ChapterPreferences({ draft, errors, options, uploads, onChange, onToggleService, onAddFiles, onRemoveFile }) {
  const showsDesignCount = asksGarments(draft) && draft.garments.some((g) => g !== "Not sure yet");

  // Sequential numbering for the questions actually shown in this chapter.
  let step = 0;
  const take = () => pad2((step += 1));
  const stageNumber = asksStage(draft) ? take() : "";
  const servicesNumber = asksStage(draft) ? take() : "";
  const deadlineNumber = take();
  const designNumber = showsDesignCount ? take() : "";
  const fulfilmentNumber = asksFulfilment(draft) ? take() : "";

  return (
    <div className="space-y-12">
      {asksStage(draft) ? (
        <Question
          id="q-process_stage"
          number={stageNumber}
          legend="Where are you in the process?"
          error={errors.process_stage}
        >
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {PROCESS_STAGES.map((stage) => (
              <OptionTile
                key={stage.value}
                name="process_stage"
                value={stage.value}
                label={stage.label}
                checked={draft.process_stage === stage.value}
                onChange={() => onChange({ process_stage: stage.value })}
              />
            ))}
          </div>
        </Question>
      ) : null}

      {asksStage(draft) ? (
        <Question
          id="q-services"
          number={servicesNumber}
          legend="What would you like ORA to handle?"
          hint="Select all that apply."
          error={errors.services}
        >
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {SERVICES.map((service) => (
              <OptionTile
                key={service.value}
                type="checkbox"
                name="services"
                value={service.value}
                label={service.label}
                note={service.note}
                checked={draft.services.includes(service.value)}
                onChange={() => onToggleService(service.value)}
              />
            ))}
          </div>
        </Question>
      ) : null}

      <UploadDrop
        id="q-files"
        copy={options.uploadCopy}
        accept={options.accept}
        files={draft.files}
        busy={uploads.busy}
        error={uploads.error}
        maxFiles={options.maxFiles}
        onAdd={onAddFiles}
        onRemove={onRemoveFile}
      />

      <Question id="q-deadline_kind" number={deadlineNumber} legend="When do you need it?" error={errors.deadline_kind}>
        <div className="flex flex-wrap gap-2">
          {DEADLINE_KINDS.map((kind) => (
            <Chip
              key={kind.value}
              type="radio"
              name="deadline_kind"
              value={kind.value}
              checked={draft.deadline_kind === kind.value}
              onChange={() => onChange({ deadline_kind: kind.value })}
            >
              {kind.label}
            </Chip>
          ))}
        </div>

        {draft.deadline_kind === "fixed_date" ? (
          <div className="mt-5 space-y-4">
            <TextField
              id="q-requested_date"
              className="max-w-[260px]"
              type="date"
              label="The date you need it by"
              hint="We confirm the date with you before production — a request isn't a promise."
              min={options.today}
              style={{ colorScheme: "dark" }}
              value={draft.requested_date}
              error={errors.requested_date}
              onChange={(event) => onChange({ requested_date: event.target.value })}
            />
            <label className="flex max-w-[420px] cursor-pointer items-start gap-3 text-[13px] font-light leading-relaxed text-ora-text/90">
              <input
                type="checkbox"
                checked={!!draft.deadline_is_event}
                onChange={(event) => onChange({ deadline_is_event: event.target.checked })}
                className="mt-1 h-4 w-4 accent-[hsl(39_38%_63%)]"
              />
              This date is tied to a fixed event.
            </label>
          </div>
        ) : null}
      </Question>

      {showsDesignCount ? (
        <Question
          id="q-design_count"
          number={designNumber}
          legend="How many separate designs or placements?"
          hint="This helps us judge production setup, not how creative you can be."
        >
          <div className="flex flex-wrap gap-2">
            {DESIGN_COUNTS.map((count) => (
              <Chip
                key={count.value}
                type="radio"
                name="design_count"
                value={count.value}
                checked={draft.design_count === count.value}
                onChange={() => onChange({ design_count: count.value })}
              >
                {count.label}
              </Chip>
            ))}
          </div>
        </Question>
      ) : null}

      {asksFulfilment(draft) ? (
        <Question
          id="q-fulfilment_method"
          number={fulfilmentNumber}
          legend="How would you like to receive your order?"
          error={errors.fulfilment_method}
        >
          <div className="flex flex-wrap gap-2">
            {FULFILMENT_OPTIONS.map((option) => (
              <Chip
                key={option.value}
                type="radio"
                name="fulfilment_method"
                value={option.value}
                checked={draft.fulfilment_method === option.value}
                onChange={() => onChange({ fulfilment_method: option.value })}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </Question>
      ) : null}

      <TextArea
        id="q-details"
        label="Anything else you'd like us to know?"
        optional
        value={draft.details}
        maxLength={options.maxDetails}
        counter={draft.details.length > options.maxDetails * 0.8 ? `${draft.details.length}/${options.maxDetails}` : ""}
        placeholder={options.detailsPlaceholder}
        error={errors.details}
        onChange={(event) => onChange({ details: event.target.value })}
      />
    </div>
  );
}