// Presentational building blocks for the intake landing. They take values and
// callbacks only — no data fetching, no business rules — and read every visual
// value from the ORA tokens (src/design/tokens.css).
//
// Visual language: Frame 06 (type, palette, champagne details) applied to the
// Frame 03 / 04 intake controls (espresso fields, champagne CTA, tracked labels).

import { forwardRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const focusRing =
  "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ora-focus";

/** Question numbering: sequential per pathway, so a skipped question never leaves a gap. */
export const pad2 = (n) => String(n).padStart(2, "0");

/** Frame 06 "Hero CTA / Arrow" (node 46:45), exported from Figma as-is. */
export function ChampagneArrow({ className }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="21"
      viewBox="0 0 24 21"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
    >
      <path
        d="M13.551 20.8979L12.1749 19.5334L20.2914 11.4285H0V9.46934H20.2914L12.1749 1.36442L13.551 0L23.9999 10.4489L13.551 20.8979Z"
        fill="currentColor"
        className="text-ora-champagne"
      />
    </svg>
  );
}

/** Tracked champagne caps — Frame 03's "YOUR IDEA. OUR PROCESS." and field labels. */
export function Eyebrow({ className, children, as: Tag = "p" }) {
  return (
    <Tag className={cn("text-[12px] font-normal uppercase tracking-ora-wide text-ora-champagne", className)}>
      {children}
    </Tag>
  );
}

export function ErrorText({ id, children, className }) {
  if (!children) return null;
  return (
    <p id={id} className={cn("mt-2 flex items-start gap-2 text-[13.5px] leading-snug text-ora-error", className)}>
      <span aria-hidden="true" className="mt-[7px] h-[5px] w-[5px] shrink-0 rotate-45 bg-ora-error" />
      {children}
    </p>
  );
}

/** A numbered question: a <fieldset> so radio/checkbox groups are announced with their legend. */
export const Question = forwardRef(function Question({ id, number, legend, hint, error, children, className }, ref) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <fieldset
      ref={ref}
      id={id}
      tabIndex={-1}
      aria-describedby={[hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined}
      aria-invalid={error ? true : undefined}
      className={cn("min-w-0 scroll-mt-28 border-0 p-0 focus:outline-none", className)}
    >
      <legend className="flex w-full items-baseline gap-4 p-0">
        <span aria-hidden="true" className="text-[12px] tabular-nums tracking-ora-wide text-ora-champagne">
          {number}
        </span>
        <span className="text-[17px] font-normal leading-snug text-ora-text [text-wrap:pretty] sm:text-[18px]">
          {legend}
        </span>
      </legend>
      {hint ? (
        <p id={hintId} className="mt-3 pl-[38px] text-[14px] font-light leading-relaxed text-ora-muted">
          {hint}
        </p>
      ) : null}
      <div className="mt-3.5">{children}</div>
      <ErrorText id={errorId}>{error}</ErrorText>
    </fieldset>
  );
});

// Every selectable control carries the same six states, in one place: default, hover,
// keyboard focus, selected, disabled, validation error. Colour never carries the state alone —
// the checkmark, the border weight and the fieldset's aria-invalid all say it too.
const selectable = cn(
  "border border-ora-line-strong/70 bg-ora-field text-ora-text transition-[border-color,background-color,color] duration-ora-fast ease-ora",
  "ora-selectable",
  "group-hover:border-ora-champagne/70 group-hover:bg-ora-raised/40",
  "peer-checked:border-ora-champagne peer-checked:bg-ora-raised",
  "peer-disabled:cursor-not-allowed peer-disabled:border-ora-line peer-disabled:bg-ora-panel/40 peer-disabled:text-ora-muted",
  focusRing,
);

/** A large selectable card backed by a native radio (or checkbox) input. */
export function OptionTile({ type = "radio", name, value, checked, onChange, label, note, className }) {
  return (
    <label className={cn("group relative block cursor-pointer", className)}>
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={cn(
          "flex h-full min-h-[80px] items-start justify-between gap-3 rounded-ora-field px-4 py-4",
          selectable,
        )}
      >
        <span className="min-w-0">
          <span className="block text-[15px] font-normal leading-snug">{label}</span>
          {note ? <span className="mt-1.5 block text-[13.5px] font-light leading-snug text-ora-muted">{note}</span> : null}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center border transition-colors",
            type === "radio" && "rounded-full",
            checked ? "border-ora-champagne bg-ora-champagne text-ora-on-champagne" : "border-ora-line-strong",
          )}
        >
          {checked ? <Check className="h-3 w-3" strokeWidth={2.5} /> : null}
        </span>
      </span>
    </label>
  );
}

/** A compact toggle for multi-select and short single-select lists. */
export function Chip({ type = "checkbox", name, value, checked, onChange, children, className }) {
  return (
    <label className="group relative inline-flex cursor-pointer">
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={cn("inline-flex min-h-[46px] items-center gap-2 rounded-ora-field px-4 text-[14px]", selectable, className)}>
        {/* The check keeps its box when unchecked, so selecting a chip never shifts its neighbours. */}
        <span
          aria-hidden="true"
          className={cn(
            "flex h-3.5 w-3.5 shrink-0 items-center justify-center transition-opacity duration-ora-fast",
            checked ? "opacity-100" : "opacity-0",
          )}
        >
          <Check className="h-3.5 w-3.5 text-ora-champagne" strokeWidth={2.25} />
        </span>
        {children}
      </span>
    </label>
  );
}

/** Frame 03 field label: Inter 12px, tracked caps, champagne. */
export function FieldLabel({ htmlFor, id, children, optional }) {
  return (
    <label htmlFor={htmlFor} id={id} className="block text-[12px] uppercase tracking-ora-label text-ora-champagne">
      {children}
      {optional ? <span className="ml-2 tracking-ora-label">(optional)</span> : null}
    </label>
  );
}

const control =
  "w-full rounded-ora-field border border-ora-line-strong/70 bg-ora-field px-[18px] text-[16px] font-light text-ora-text placeholder:text-ora-cream/55 transition-colors duration-ora-fast hover:border-ora-champagne/60 focus:border-ora-champagne focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ora-focus aria-[invalid=true]:border-ora-error";

export const TextField = forwardRef(function TextField(
  { id, label, hint, error, adornment, className, ...props },
  ref,
) {
  return (
    <div className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-[13.5px] font-light leading-relaxed text-ora-muted">
          {hint}
        </p>
      ) : null}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        className={cn(control, "mt-3 min-h-[58px]")}
        {...props}
      />
      {adornment}
      <ErrorText id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
});

export function TextArea({ id, label, optional, hint, error, counter, className, ...props }) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <FieldLabel htmlFor={id} optional={optional}>
          {label}
        </FieldLabel>
        {counter ? <span className="text-[11.5px] tabular-nums text-ora-muted">{counter}</span> : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-[13.5px] font-light leading-relaxed text-ora-muted">
          {hint}
        </p>
      ) : null}
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        className={cn(control, "mt-3 min-h-[128px] py-4 leading-relaxed")}
        {...props}
      />
      <ErrorText id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
}

/** Frame 03 / 04 "Continue CTA": champagne fill, espresso caps, 3px corners. */
export function PrimaryButton({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "group inline-flex min-h-[60px] items-center justify-between gap-8 rounded-ora-button bg-ora-champagne px-7 text-[14px] font-medium uppercase tracking-[0.1em] text-ora-on-champagne transition-[background-color] duration-ora-fast ease-ora hover:bg-[hsl(35_35%_31%)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Quiet secondary action: tracked caps in muted cream. */
export function TextButton({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-[44px] items-center gap-2 text-[12.5px] uppercase tracking-ora-label text-ora-muted transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Outlined secondary link/button used on the confirmation. */
export const outlineAction =
  "inline-flex min-h-[54px] items-center justify-between gap-6 rounded-ora-button border border-ora-champagne/70 px-6 text-[13px] font-medium uppercase tracking-[0.1em] text-ora-text transition-colors hover:border-ora-champagne hover:bg-ora-champagne/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus";

/** Solid champagne link, for actions that navigate. */
export const solidAction =
  "inline-flex min-h-[54px] items-center justify-between gap-6 rounded-ora-button bg-ora-champagne px-6 text-[13px] font-medium uppercase tracking-[0.1em] text-ora-on-champagne transition-colors duration-ora-fast hover:bg-[hsl(35_35%_31%)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus";