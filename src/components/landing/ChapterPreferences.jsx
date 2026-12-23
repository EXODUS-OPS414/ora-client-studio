import { useState } from "react";
import { Chip, OptionTile, Question, TextArea, TextField, TextButton, pad2 } from "@/components/landing/primitives";
import { UploadDisclosure } from "@/components/landing/UploadDisclosure";
import {
  DEADLINE_KINDS,
  DESIGN_COUNTS,
  IDEA_DESCRIPTION,
  PROCESS_STAGES,
  avenueOf,
  servicesForAvenue,
} from "@/features/intake/content";
import { asksDesignCount, asksIdeaDescription, asksServices, asksStage } from "@/features/intake/schema";
import { suggestedServices } from "@/features/intake/services";

/** Chapter II: where the project stands, what ORA should handle, files and timing. */
export function ChapterPreferences({ draft, errors, options, uploads, onChange, onToggleService, onAddFiles, onRemoveFile }) {
  const showsDesignCount = asksDesignCount(draft);
  // An idea with nothing attached to it is written out here, and references are asked for by name.
  const idea = asksIdeaDescription(draft);
  // Someone who is still figuring the project out has told us nothing else yet, so the same box is
  // offered to them — as an invitation, never a requirement.
  const ideaCopy = idea || draft.project_type === "guidance";

  // Services: what fits this project type comes first, already ticked and freely editable. The rest
  // stay behind "See all services" — and stay open whenever the client has picked one of them, so a
  // chosen answer is never hidden.
  const [showAllServices, setShowAllServices] = useState(false);
  const suggested = suggestedServices(draft);
  const chosenOther = (draft.services ?? []).filter((value) => !suggested.includes(value));
  const servicesExpanded = showAllServices || chosenOther.length > 0;
  // Only the services this avenue can actually deliver are offered — never a longer list to look
  // thorough. A branded project is never sold garment development, a custom one never sold sourcing.
  const offerable = servicesForAvenue(avenueOf(draft.project_type));
  const suggestedList = offerable.filter((service) => suggested.includes(service.value));
  const otherList = offerable.filter((service) => !suggested.includes(service.value));
  const serviceTile = (service) => (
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
  );

  // Sequential numbering for the questions actually shown in this chapter.
  let step = 0;
  const take = () => pad2((step += 1));
  const stageNumber = asksStage(draft) ? take() : "";
  const servicesNumber = asksServices(draft) ? take() : "";
  const deadlineNumber = take();
  const designNumber = showsDesignCount ? take() : "";

  return (
    <div className="space-y-10">
      {asksStage(draft) ? (
        <Question
          id="q-process_stage"
          number={stageNumber}
          legend="What do you have so far?"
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

      {ideaCopy ? (
        <TextArea
          id="q-details"
          label={IDEA_DESCRIPTION.label}
          hint={IDEA_DESCRIPTION.hint}
          optional={!ideaCopy}
          value={draft.details}
          maxLength={options.maxDetails}
          placeholder={IDEA_DESCRIPTION.placeholder}
          error={errors.details}
          onChange={(event) => onChange({ details: event.target.value })}
        />
      ) : null}

      {asksServices(draft) ? (
        <Question
          id="q-services"
          number={servicesNumber}
          legend="How can we help?"
          error={errors.services}
        >
          {suggestedList.length ? (
            <p className="mb-3 text-[12px] uppercase tracking-ora-label text-ora-champagne">
              Recommended for your project
            </p>
          ) : null}
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">{suggestedList.map(serviceTile)}</div>
          {otherList.length && !servicesExpanded ? (
            <TextButton onClick={() => setShowAllServices(true)} aria-expanded="false" className="mt-3">
              See all services ({otherList.length})
            </TextButton>
          ) : null}
          {servicesExpanded ? (
            <>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">{otherList.map(serviceTile)}</div>
              {showAllServices && !chosenOther.length ? (
                <TextButton onClick={() => setShowAllServices(false)} aria-expanded="true" className="mt-3">
                  Show suggested only
                </TextButton>
              ) : null}
            </>
          ) : null}
        </Question>
      ) : null}

      <UploadDisclosure
        id="q-files"
        copy={ideaCopy ? IDEA_DESCRIPTION.uploadCopy : options.uploadCopy}
        accept={options.accept}
        files={draft.files}
        busy={uploads.busy}
        error={uploads.error}
        invalid={ideaCopy && !!errors.details}
        optional={!ideaCopy}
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
              style={{ colorScheme: "light" }}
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

      {/* When the idea is being described above, this is the same field: one notes box, never two. */}
      {ideaCopy ? null : (
        <TextArea
          id="q-details"
          label="Additional details"
          optional
          value={draft.details}
          maxLength={options.maxDetails}
          counter={draft.details.length > options.maxDetails * 0.8 ? `${draft.details.length}/${options.maxDetails}` : ""}
          placeholder={options.detailsPlaceholder}
          error={errors.details}
          onChange={(event) => onChange({ details: event.target.value })}
        />
      )}
    </div>
  );
}