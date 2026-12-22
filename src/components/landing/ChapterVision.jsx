import { useState } from "react";
import { Chip, OptionTile, Question, TextField, pad2 } from "@/components/landing/primitives";
import { AUDIENCES, AVENUES, PROJECT_TYPE_UNSURE, avenueProjectTypes } from "@/features/intake/content";
import {
  asksDevelopment,
  asksGarments,
  asksQuantity,
  audienceIsAsked,
  effectiveAudience,
  isBelowGuideline,
  orgNameChapter,
} from "@/features/intake/schema";
import { DevelopmentQuestions } from "@/components/landing/DevelopmentQuestions";
import { QuantityQuestion } from "@/components/landing/QuantityQuestion";
import { ReorderQuestions } from "@/components/landing/ReorderQuestions";

/**
 * Chapter I: what the project is, who it's for, how much, and whether it needs development.
 * Questions appear only where they mean something, and are numbered in the order shown, so a
 * design-only request never sees a garment question and a reorder never sees a production one.
 */
export function ChapterVision({
  draft,
  errors,
  settings,
  options,
  onChange,
  onToggleGarment,
  onToggleReorderChange,
  onToggleEvaluation,
  linkedAvenue = "",
  onChangeAvenue,
}) {
  // A deep link that already chose the door shows it as one line; Change reopens the chooser in place.
  const [choosing, setChoosing] = useState(false);
  const linked = linkedAvenue && draft.avenue === linkedAvenue && !choosing;
  const linkedLabel = AVENUES.find((avenue) => avenue.value === linkedAvenue)?.label ?? "";

  const showsAudience = audienceIsAsked(draft.project_type);
  const showsReorder = draft.project_type === "reorder";
  const showsGarments = asksGarments(draft);
  // A reorder asks its own quantity question inside ReorderQuestions.
  const showsQuantity = asksQuantity(draft) && !showsReorder;
  const showsDevelopment = asksDevelopment(draft);
  const showsLowVolume = showsQuantity && isBelowGuideline(draft, settings);
  const orgHere = orgNameChapter(draft) === 0;

  // The avenue is always asked; the project type only once a door has been chosen.
  const showsTypes = !!draft.avenue;
  let step = 1;
  const avenueNumber = pad2(step);
  const projectTypeNumber = showsTypes ? pad2((step += 1)) : "";
  const audienceNumber = showsAudience ? pad2((step += 1)) : "";
  const garmentsNumber = showsGarments ? pad2((step += 1)) : "";
  const quantityStart = showsQuantity ? step + 1 : 0;
  if (showsQuantity) step += showsLowVolume ? 2 : 1;
  const developmentStart = showsDevelopment ? step + 1 : 0;
  const reorderStart = showsReorder ? step + 1 : 0;

  return (
    <div className="space-y-12">
      {/* The door: everything after this question is written for the avenue it opens. */}
      {linked ? (
        <div id="q-avenue" className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-ora-line pb-5">
          <p className="font-ora-display text-[clamp(1.5rem,2.4vw,2rem)] italic leading-none text-ora-champagne">
            {linkedLabel}
          </p>
          <button
            type="button"
            onClick={() => setChoosing(true)}
            className="inline-flex min-h-[44px] items-center text-[12.5px] uppercase tracking-ora-label text-ora-muted underline decoration-ora-line-strong underline-offset-[6px] transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
          >
            Change
          </button>
        </div>
      ) : (
        <Question id="q-avenue" number={avenueNumber} legend="Which way are you starting?" error={errors.avenue}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {AVENUES.map((avenue) => (
              <OptionTile
                key={avenue.value}
                name="avenue"
                value={avenue.value}
                label={avenue.label}
                note={avenue.note}
                checked={draft.avenue === avenue.value}
                onChange={() => {
                  onChange({ avenue: avenue.value });
                  onChangeAvenue?.("");
                }}
              />
            ))}
          </div>
          <div className="mt-3">
            <OptionTile
              name="project_type"
              value={PROJECT_TYPE_UNSURE.value}
              label={PROJECT_TYPE_UNSURE.label}
              note={PROJECT_TYPE_UNSURE.note}
              checked={draft.project_type === PROJECT_TYPE_UNSURE.value}
              onChange={() => {
                onChange({ avenue: "", project_type: PROJECT_TYPE_UNSURE.value });
                onChangeAvenue?.("");
              }}
            />
          </div>
        </Question>
      )}

      {showsTypes ? (
        <Question
          id="q-project_type"
          number={projectTypeNumber}
          legend={draft.avenue === "custom" ? "What are we developing?" : "What are we making?"}
          error={errors.project_type}
        >
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {avenueProjectTypes(draft.avenue).map((type) => (
              <OptionTile
                key={type.value}
                name="project_type"
                value={type.value}
                label={type.label}
                note={type.note}
                checked={draft.project_type === type.value}
                onChange={() => onChange({ project_type: type.value })}
              />
            ))}
          </div>
        </Question>
      ) : null}

      {showsReorder ? (
        <ReorderQuestions
          draft={draft}
          errors={errors}
          onChange={onChange}
          onToggleChange={onToggleReorderChange}
          start={reorderStart}
        />
      ) : null}

      {showsAudience ? (
        <Question id="q-audience" number={audienceNumber} legend="Who is this for?" error={errors.audience}>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {AUDIENCES.map((audience) => (
              <OptionTile
                key={audience.value}
                name="audience"
                value={audience.value}
                label={audience.label}
                note={audience.note}
                checked={draft.audience === audience.value}
                onChange={() => onChange({ audience: audience.value })}
              />
            ))}
          </div>
          {orgHere ? (
            <TextField
              id="q-organization_name"
              className="mt-5 max-w-[460px]"
              label="Organization or brand name"
              optional={effectiveAudience(draft) === "brand"}
              placeholder="e.g. Lakeside Hockey Association"
              autoComplete="organization"
              hint={effectiveAudience(draft) === "brand" ? "Leave blank if the brand doesn't have a name yet." : undefined}
              value={draft.organization_name}
              error={errors.organization_name}
              onChange={(event) => onChange({ organization_name: event.target.value })}
            />
          ) : null}
        </Question>
      ) : null}

      {showsGarments ? (
        <Question
          id="q-garments"
          number={garmentsNumber}
          legend={showsDevelopment ? "Which garment are we developing?" : "Which garments are you considering?"}
          hint="Select all that apply — “Not sure yet” is a fine answer."
          error={errors.garments}
        >
          <div className="flex flex-wrap gap-2">
            {options.garments.map((garment) => (
              <Chip
                key={garment}
                name="garments"
                value={garment}
                checked={draft.garments.includes(garment)}
                onChange={() => onToggleGarment(garment)}
              >
                {garment}
              </Chip>
            ))}
          </div>
          {draft.garments.includes("Other") ? (
            <TextField
              id="q-garment_note"
              className="mt-5 max-w-[460px]"
              label="What else?"
              optional
              placeholder="e.g. aprons, tote bags, scarves"
              value={draft.garment_note}
              onChange={(event) => onChange({ garment_note: event.target.value })}
            />
          ) : null}
        </Question>
      ) : null}

      {showsQuantity ? (
        <QuantityQuestion draft={draft} errors={errors} settings={settings} onChange={onChange} start={quantityStart} />
      ) : null}

      {showsDevelopment ? (
        <DevelopmentQuestions
          draft={draft}
          errors={errors}
          onChange={onChange}
          onToggleEvaluation={onToggleEvaluation}
          start={developmentStart}
        />
      ) : null}
    </div>
  );
}