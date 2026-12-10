import { useRef, useState } from "react";
import { FileText, Loader2, Mail, Phone, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Chip, ErrorText, OptionTile, Question, TextArea, TextField } from "@/components/landing/primitives";

// Every field's DOM id is `q-<field>` so the container can move focus to the first problem.

export function ChapterVision({ draft, errors, options, onChange, onToggleGarment }) {
  const typedQuantity = String(draft.quantity_exact ?? "");
  return (
    <div className="space-y-12">
      <Question id="q-project_type" number="01" legend="What are we creating?" error={errors.project_type}>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {options.projectTypes.map((type) => (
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

      <Question id="q-order_type" number="02" legend="Who is it for?" error={errors.order_type}>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {options.orderTypes.map((type) => (
            <OptionTile
              key={type.value}
              name="order_type"
              value={type.value}
              label={type.label}
              note={type.note}
              checked={draft.order_type === type.value}
              onChange={() => onChange({ order_type: type.value })}
            />
          ))}
        </div>
        {draft.order_type === "organization" ? (
          <TextField
            id="q-organization_name"
            className="mt-5 max-w-[460px]"
            label="Organization or business name"
            placeholder="e.g. Lakeside Hockey Association"
            autoComplete="organization"
            value={draft.organization_name}
            error={errors.organization_name}
            onChange={(event) => onChange({ organization_name: event.target.value })}
          />
        ) : null}
      </Question>

      <Question
        id="q-garments"
        number="03"
        legend="Which garments?"
        hint="Select all that apply."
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
      </Question>

      <Question id="q-quantity" number="04" legend="How many pieces?" hint={options.quantityNote} error={errors.quantity}>
        <div className="flex flex-wrap items-center gap-2">
          {options.quantityPresets.map((n) => (
            <Chip
              key={n}
              type="radio"
              name="quantity_preset"
              value={String(n)}
              checked={!draft.quantity_undecided && typedQuantity === String(n)}
              onChange={() => onChange({ quantity_exact: String(n), quantity_undecided: false, quantity: undefined })}
            >
              {n}
            </Chip>
          ))}
          <Chip
            type="radio"
            name="quantity_preset"
            value="undecided"
            checked={!!draft.quantity_undecided}
            onChange={() => onChange({ quantity_undecided: true, quantity_exact: "", quantity: undefined })}
          >
            Not sure yet
          </Chip>
        </div>
        <TextField
          id="q-quantity_exact"
          className="mt-4 max-w-[220px]"
          label="Or type the exact number"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          placeholder="e.g. 11"
          value={draft.quantity_undecided ? "" : typedQuantity}
          onChange={(event) =>
            onChange({ quantity_exact: event.target.value.replace(/[^\d,]/g, "").slice(0, 7), quantity_undecided: false, quantity: undefined })
          }
        />
      </Question>

      <Question id="q-development_stage" number="05" legend="Where is it today?" error={errors.development_stage}>
        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {options.stages.map((stage) => (
            <OptionTile
              key={stage.value}
              name="development_stage"
              value={stage.value}
              label={stage.value}
              note={stage.note}
              checked={draft.development_stage === stage.value}
              onChange={() => onChange({ development_stage: stage.value })}
            />
          ))}
        </div>
      </Question>
    </div>
  );
}

const formatBytes = (bytes) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function UploadDrop({ id, copy, accept, files, busy, error, maxFiles, onAdd, onRemove }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const full = files.length >= maxFiles;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p id={`${id}-label`} className="text-[12px] uppercase tracking-ora-label text-ora-champagne">
          {copy.label} <span className="ml-1">(optional)</span>
        </p>
        <span className="text-[11.5px] tabular-nums text-ora-muted">
          {files.length}/{maxFiles}
        </span>
      </div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!full) onAdd(event.dataTransfer.files);
        }}
        className={cn(
          "mt-2.5 flex flex-col items-center gap-4 rounded-ora-field border border-dashed px-5 py-7 text-center transition-colors duration-ora-fast sm:flex-row sm:text-left",
          dragging ? "border-ora-champagne bg-ora-raised" : "border-ora-line-strong bg-ora-field/60",
        )}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-ora-champagne/60 text-ora-champagne">
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" strokeWidth={1.6} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-ora-text">
            {busy ? `Uploading ${busy} file${busy > 1 ? "s" : ""} privately…` : "Drop files here, or browse."}
          </p>
          <p id={`${id}-hint`} className="mt-1 text-[12.5px] font-light leading-relaxed text-ora-muted">
            {copy.hint} {copy.privacy}
          </p>
        </div>
        <button
          type="button"
          id={id}
          disabled={full}
          aria-describedby={`${id}-label ${id}-hint`}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[46px] shrink-0 items-center rounded-ora-button border border-ora-champagne/70 px-6 text-[12.5px] font-medium uppercase tracking-ora-label text-ora-text transition-colors hover:border-ora-champagne hover:bg-ora-champagne/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus disabled:opacity-40"
        >
          Browse
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(event) => {
            onAdd(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      <div aria-live="polite">
        <ErrorText>{error}</ErrorText>
      </div>
      {files.length ? (
        <ul className="mt-3 divide-y divide-ora-line rounded-ora-field border border-ora-line bg-ora-field" aria-label="Attached files">
          {files.map((file) => (
            <li key={file.file_uri} className="flex items-center justify-between gap-3 py-1.5 pl-4 pr-1.5">
              <span className="flex min-w-0 items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-ora-champagne" aria-hidden="true" strokeWidth={1.6} />
                <span className="truncate text-[13px] text-ora-text">{file.file_name}</span>
                <span className="shrink-0 text-[11.5px] text-ora-muted">{formatBytes(file.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => onRemove(file.file_uri)}
                aria-label={`Remove ${file.file_name}`}
                className="flex h-10 w-10 items-center justify-center text-ora-muted transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-ora-focus"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function ChapterPreferences({
  draft,
  errors,
  options,
  uploads,
  onChange,
  onToggleDecoration,
  onAddFiles,
  onRemoveFile,
}) {
  return (
    <div className="space-y-12">
      <Question
        id="q-decoration_methods"
        number="06"
        legend="How should it be decorated?"
        hint="Select all that apply."
        error={errors.decoration_methods}
      >
        <div className="flex flex-wrap gap-2">
          {options.decorations.map((method) => (
            <Chip
              key={method.value}
              name="decoration_methods"
              value={method.value}
              checked={draft.decoration_methods.includes(method.value)}
              onChange={() => onToggleDecoration(method.value)}
            >
              {method.label}
            </Chip>
          ))}
        </div>
      </Question>

      <Question
        id="q-involvement"
        number="07"
        legend="How involved would you like ORA to be?"
        error={errors.involvement}
      >
        <div className="grid gap-2.5 xl:grid-cols-3">
          {options.involvement.map((option) => (
            <OptionTile
              key={option.value}
              name="involvement"
              value={option.value}
              label={option.label}
              note={option.note}
              checked={draft.involvement === option.value}
              onChange={() => onChange({ involvement: option.value })}
            />
          ))}
        </div>
      </Question>

      <Question
        id="q-fulfilment_method"
        number="08"
        legend="How should it reach you?"
        error={errors.fulfilment_method}
      >
        <div className="flex flex-wrap gap-2">
          {options.fulfilment.map((option) => (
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
        <TextField
          id="q-requested_date"
          className="mt-5 max-w-[260px]"
          type="date"
          label="Date you need it by (optional)"
          hint="We confirm dates with you before production."
          min={options.today}
          style={{ colorScheme: "dark" }}
          value={draft.requested_date}
          error={errors.requested_date}
          onChange={(event) => onChange({ requested_date: event.target.value })}
        />
      </Question>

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

      <TextArea
        id="q-details"
        label="Anything else we should know?"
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

export function ChapterConnect({ draft, errors, copy, contact, review, onChange, onHoneypot }) {
  const ContactIcon = contact.kind === "phone" ? Phone : Mail;
  return (
    <div className="space-y-10">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          id="q-name"
          label={copy.nameLabel}
          placeholder={copy.namePlaceholder}
          autoComplete="name"
          value={draft.name}
          error={errors.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <TextField
          id="q-contact"
          label={copy.contactLabel}
          hint={copy.contactHint}
          placeholder={copy.contactPlaceholder}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={draft.contact}
          error={errors.contact}
          onChange={(event) => onChange({ contact: event.target.value })}
          adornment={
            contact.kind ? (
              <p className="mt-2.5 flex items-center gap-2 text-[12.5px] text-ora-champagne" aria-live="polite">
                <ContactIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {contact.kind === "email" ? "We'll reply by email." : "We'll call or text you."}
              </p>
            ) : null
          }
        />
      </div>

      {/* Bots fill every field; people never see this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company website
          <input type="text" tabIndex={-1} autoComplete="off" onChange={(event) => onHoneypot(event.target.value)} />
        </label>
      </div>

      {review}

      <p className="max-w-[60ch] text-[13px] font-light leading-relaxed text-ora-text/90">{copy.consent}</p>
    </div>
  );
}

/** A read-back of every answer, grouped by chapter, each with an edit link. */
export function ReviewPanel({ groups, onEdit }) {
  return (
    <section aria-labelledby="review-heading" className="rounded-ora-field border border-ora-line bg-ora-panel">
      <h3
        id="review-heading"
        className="border-b border-ora-line px-5 py-4 text-[12px] font-normal uppercase tracking-ora-wide text-ora-champagne"
      >
        Review your project
      </h3>
      <div className="divide-y divide-ora-line">
        {groups.map((group, index) => (
          <div key={group.title} className="grid gap-3 px-5 py-4 sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:gap-6">
            <p className="font-ora-display text-[22px] italic leading-tight text-ora-text">{group.title}</p>
            <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
              {group.rows.map((row) => (
                <div key={row.label} className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-ora-label text-ora-muted">{row.label}</dt>
                  <dd className="mt-1 break-words text-[14px] font-light text-ora-text">{row.value}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              onClick={() => onEdit(index)}
              aria-label={`Edit ${group.title}`}
              className="inline-flex min-h-[44px] items-start self-start text-[12px] font-medium uppercase tracking-ora-label text-ora-text underline decoration-ora-champagne decoration-2 underline-offset-[6px] hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus sm:min-h-0"
            >
              Edit
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
