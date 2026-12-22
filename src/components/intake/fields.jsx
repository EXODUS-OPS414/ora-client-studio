import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function Field({ id, label, hint, error, required, optionalLabel = "optional", children }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[12.5px] font-medium text-foreground">
        {label}{" "}
        {required ? (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        ) : optionalLabel ? (
          <span className="text-[11px] font-normal text-muted-foreground">{optionalLabel}</span>
        ) : null}
      </label>
      {hint ? <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{hint}</p> : null}
      <div className="mt-3">{children}</div>
      {error ? (
        <p role="alert" className="mt-2 text-[13px] text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

// 16px keeps iOS from zooming the viewport when a client taps a field; the 48px height is the
// touch target. Both matter most on the portal forms a client fills in on a phone.
const control =
  "min-h-[48px] w-full border border-border bg-card px-3 text-[16px] text-foreground transition-colors duration-150 placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none focus:ring-0";

export function TextInput({ className, ...props }) {
  return <input {...props} className={cn(control, className)} />;
}

export function TextArea({ className, ...props }) {
  return <textarea {...props} className={cn(control, "min-h-[112px] py-3 leading-relaxed", className)} />;
}

export function SelectField({ options, placeholder, className, ...props }) {
  return (
    <select {...props} className={cn(control, "appearance-none pr-8", className)}>
      {placeholder ? <option value="">{placeholder}</option> : null}
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function ChipGroup({ options, value = [], onChange, multiple = true, label }) {
  const toggle = (option) => {
    if (multiple) {
      onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);
    } else {
      onChange(value === option ? "" : option);
    }
  };

  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = multiple ? value.includes(option) : value === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(option)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 border px-3 text-[13.5px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              active
                ? "border-pub-oak bg-secondary text-foreground"
                : "border-border bg-card text-muted-foreground hover:border-pub-oak/60 hover:text-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex h-3.5 w-3.5 shrink-0 items-center justify-center transition-opacity duration-150",
                active ? "opacity-100" : "opacity-0",
              )}
            >
              <Check className="h-3.5 w-3.5 text-pub-oak" strokeWidth={2.25} />
            </span>
            {option}
          </button>
        );
      })}
    </div>
  );
}