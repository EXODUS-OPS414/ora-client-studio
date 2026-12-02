import {
  ARTWORK_STATUS,
  BUDGET_RANGES,
  CREATIVE_DELIVERABLES,
  DATE_FLEXIBILITY,
  DEVELOPMENT_STAGES,
  GARMENT_CATEGORIES,
  QUANTITY_RANGES,
  WORK_ENVIRONMENTS,
} from "@/lib/intakeOptions";
import { ChipGroup, Field, SelectField, TextArea, TextInput } from "@/components/intake/fields";

const NEEDS_QUANTITY = ["uniforms", "merchandise", "brand_development", "reorder"];
const NEEDS_GARMENTS = ["uniforms", "merchandise", "brand_development", "reorder"];

export function StageDirection({ draft, update, errors }) {
  const p = draft.purpose;
  const needsGarments = NEEDS_GARMENTS.includes(p);
  const needsQuantity = NEEDS_QUANTITY.includes(p);
  const descriptionRequired = ["guidance", "other", "creative_design"].includes(p);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight tracking-[-0.01em]">
          Tell us about the project.
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
          Only the questions that matter for this kind of project. "Not sure yet" is always a good answer.
        </p>
      </div>

      {p === "reorder" ? (
        <div className="border border-border bg-card p-4">
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            We retrieve your previously approved specification — garments, sizes, artwork and placement — once we have
            verified your identity. Share the reference if you have it; the studio will confirm the rest.
          </p>
          <div className="mt-4">
            <Field id="reorder_reference" label="Previous project reference" hint="For example ORA-2025-0084, or the name of the program.">
              <TextInput
                id="reorder_reference"
                value={draft.reorder_reference}
                onChange={(event) => update({ reorder_reference: event.target.value })}
                placeholder="ORA-2025-0084"
              />
            </Field>
          </div>
        </div>
      ) : null}

      {p === "uniforms" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="work_environment" label="Work environment" hint="Helps us judge durability, comfort and laundering.">
            <SelectField
              id="work_environment"
              value={draft.work_environment}
              onChange={(event) => update({ work_environment: event.target.value })}
              options={WORK_ENVIRONMENTS}
              placeholder="Select an environment"
            />
          </Field>
          <Field id="intended_use" label="Who wears these, and how?">
            <TextInput
              id="intended_use"
              value={draft.intended_use}
              onChange={(event) => update({ intended_use: event.target.value })}
              placeholder="Field technicians, front desk, kitchen team…"
            />
          </Field>
        </div>
      ) : null}

      {p === "merchandise" ? (
        <Field id="intended_use" label="Event or program" hint="Event name, date and how garments reach attendees.">
          <TextInput
            id="intended_use"
            value={draft.intended_use}
            onChange={(event) => update({ intended_use: event.target.value })}
            placeholder="Annual gala, staff retreat, fundraiser…"
          />
        </Field>
      ) : null}

      {p === "brand_development" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="development_stage" label="Development stage">
            <SelectField
              id="development_stage"
              value={draft.development_stage}
              onChange={(event) => update({ development_stage: event.target.value })}
              options={DEVELOPMENT_STAGES}
              placeholder="Select a stage"
            />
          </Field>
          <Field id="intended_use" label="Garment concept">
            <TextInput
              id="intended_use"
              value={draft.intended_use}
              onChange={(event) => update({ intended_use: event.target.value })}
              placeholder="Heavyweight boxy tee, cropped work jacket…"
            />
          </Field>
        </div>
      ) : null}

      {p === "creative_design" ? (
        <Field id="deliverables" label="What do you need designed?" hint="Select everything that applies.">
          <ChipGroup
            label="Creative deliverables"
            options={CREATIVE_DELIVERABLES}
            value={draft.creative_deliverables}
            onChange={(next) => update({ creative_deliverables: next })}
          />
        </Field>
      ) : null}

      {needsGarments ? (
        <Field
          id="garments"
          label="Garment categories"
          required
          optionalLabel=""
          hint="Select as many as you need — each becomes its own line in the project brief."
          error={errors.garment_categories}
        >
          <ChipGroup
            label="Garment categories"
            options={GARMENT_CATEGORIES}
            value={draft.garment_categories}
            onChange={(next) => update({ garment_categories: next })}
          />
        </Field>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="quantity_range" label="Estimated quantity" required={needsQuantity} optionalLabel="optional">
          <SelectField
            id="quantity_range"
            value={draft.quantity_range}
            onChange={(event) => update({ quantity_range: event.target.value })}
            options={QUANTITY_RANGES}
            placeholder="Select a range"
          />
        </Field>
        <Field id="budget_range" label="Budget range">
          <SelectField
            id="budget_range"
            value={draft.budget_range}
            onChange={(event) => update({ budget_range: event.target.value })}
            options={BUDGET_RANGES}
            placeholder="Select a range"
          />
        </Field>
      </div>
      {errors.quantity_range ? (
        <p role="alert" className="-mt-4 text-[12px] text-destructive">
          {errors.quantity_range}
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="target_date" label={p === "merchandise" ? "Event date" : "Date you need it by"}>
          <TextInput
            id="target_date"
            type="date"
            value={draft.target_date}
            onChange={(event) => update({ target_date: event.target.value })}
          />
        </Field>
        <Field id="date_flexibility" label="How fixed is that date?">
          <SelectField
            id="date_flexibility"
            value={draft.date_flexibility}
            onChange={(event) => update({ date_flexibility: event.target.value })}
            options={DATE_FLEXIBILITY}
            placeholder="Select"
          />
        </Field>
      </div>

      <Field id="artwork_status" label="Where is your artwork?">
        <SelectField
          id="artwork_status"
          value={draft.artwork_status}
          onChange={(event) => update({ artwork_status: event.target.value })}
          options={ARTWORK_STATUS}
          placeholder="Select"
        />
      </Field>

      <Field
        id="description"
        label="Anything else we should know?"
        required={descriptionRequired}
        optionalLabel="optional"
        hint={
          descriptionRequired
            ? "Describe what you have in mind — references, constraints, timing."
            : "Special requirements, previous programs, preferences."
        }
        error={errors.description}
      >
        <TextArea
          id="description"
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
          placeholder="Tell us what you envision…"
        />
      </Field>

      <Field id="special_requirements" label="Special requirements" hint="Replenishment needs, distribution, decoration constraints, accessibility.">
        <TextArea
          id="special_requirements"
          value={draft.special_requirements}
          onChange={(event) => update({ special_requirements: event.target.value })}
          className="min-h-[88px]"
        />
      </Field>

      <Field id="title" label="Name this project" hint="Optional — we will generate one from your answers if you skip it.">
        <TextInput
          id="title"
          value={draft.title}
          onChange={(event) => update({ title: event.target.value })}
          placeholder="Spring staff uniform program"
        />
      </Field>
    </div>
  );
}