// Presentational building blocks for the intake landing. They take values and
// callbacks only — no data fetching, no business rules — and read every visual
// value from the ORA tokens (src/design/tokens.css).

import { forwardRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const focusRing =
  "peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ora-focus";

export function Eyebrow({ className, children, as: Tag = "p" }) {
  return <Tag className={cn("text-[10.5px] font-medium uppercase tracking-eyebrow", className)}>{children}</Tag>;
}

export function ErrorText({ id, children, className }) {
  if (!children) return null;
  return (
    <p id={id} className={cn("mt-2 text-[12.5px] text-ora-error", className)}>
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
      <legend className="flex w-full items-baseline gap-3 p-0">
        <span aria-hidden="true" className="font-ora-display text-[15px] italic text-ora-muted">
          {number}
        </span>
        <span className="text-[15px] font-medium text-ora-text">{legend}</span>
      </legend>
      {hint ? (
        <p id={hintId} className="mt-1 pl-7 text-[12.5px] text-ora-muted">
          {hint}
        </p>
      ) : null}
      <div className="mt-4">{children}</div>
      <ErrorText id={errorId}>{error}</ErrorText>
    </fieldset>
  );
});

/** A large selectable card backed by a native radio (or checkbox) input. */
export function OptionTile({ type = "radio", name, value, checked, onChange, label, note, className }) {
  return (
    <label className={cn("group relative block cursor-pointer", className)}>
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={cn(
          "flex h-full min-h-[76px] items-start justify-between gap-3 border px-4 py-3.5 transition-colors duration-ora-fast ease-ora",
          "border-ora-sand bg-ora-white text-ora-text group-hover:border-ora-charcoal",
          "peer-checked:border-ora-charcoal peer-checked:bg-ora-charcoal peer-checked:text-ora-cream",
          focusRing,
        )}
      >
        <span className="min-w-0">
          <span className="block text-[14px] font-medium leading-snug">{label}</span>
          {note ? (
            <span
              className={cn("mt-1 block text-[12px] leading-snug", checked ? "text-ora-cream/75" : "text-ora-muted")}
            >
              {note}
            </span>
          ) : null}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center border transition-colors",
            type === "radio" && "rounded-full",
            checked ? "border-ora-cream bg-ora-cream text-ora-charcoal" : "border-ora-sand",
          )}
        >
          {checked ? <Check className="h-3 w-3" strokeWidth={2.5} /> : null}
        </span>
      </span>
    </label>
  );
}

/** A compact toggle for multi-select and short single-select lists. */
export function Chip({ type = "checkbox", name, value, checked, onChange, children }) {
  return (
    <label className="group relative inline-flex cursor-pointer">
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className={cn(
          "inline-flex min-h-[44px] items-center gap-2 border px-4 text-[13.5px] transition-colors duration-ora-fast ease-ora",
          "border-ora-sand bg-ora-white text-ora-text group-hover:border-ora-charcoal",
          "peer-checked:border-ora-charcoal peer-checked:bg-ora-charcoal peer-checked:text-ora-cream",
          focusRing,
        )}
      >
        {checked ? <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.25} /> : null}
        {children}
      </span>
    </label>
  );
}

const control =
  "w-full border border-ora-sand bg-ora-white px-4 text-[16px] text-ora-text placeholder:text-ora-muted transition-colors duration-ora-fast hover:border-ora-charcoal/60 focus:border-ora-charcoal focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ora-focus aria-[invalid=true]:border-ora-error";

export const TextField = forwardRef(function TextField(
  { id, label, hint, error, adornment, className, ...props },
  ref,
) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[13px] font-medium text-ora-text">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[12.5px] text-ora-muted">
          {hint}
        </p>
      ) : null}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        className={cn(control, "mt-2 min-h-[52px]")}
        {...props}
      />
      {adornment}
      <ErrorText id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
});

export function TextArea({ id, label, optional, error, counter, className, ...props }) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="block text-[13px] font-medium text-ora-text">
          {label} {optional ? <span className="font-normal text-ora-muted">— optional</span> : null}
        </label>
        {counter ? <span className="text-[11.5px] tabular-nums text-ora-muted">{counter}</span> : null}
      </div>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(control, "mt-2 min-h-[120px] py-3 leading-relaxed")}
        {...props}
      />
      <ErrorText id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
}

export function PrimaryButton({ className, children, tone = "charcoal", ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "group inline-flex min-h-[54px] items-center justify-between gap-8 px-6 text-[12px] font-medium uppercase tracking-[0.18em] transition-[opacity,transform] duration-ora-fast ease-ora focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-60",
        tone === "cream"
          ? "bg-ora-cream text-ora-charcoal hover:bg-ora-white focus-visible:outline-ora-cream"
          : "bg-ora-charcoal text-ora-cream hover:opacity-90 focus-visible:outline-ora-focus",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextButton({ className, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-[44px] items-center gap-2 text-[12px] uppercase tracking-[0.16em] text-ora-muted transition-colors hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
