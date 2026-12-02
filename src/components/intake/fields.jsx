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
      {hint ? <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{hint}</p> : null}
      <div className="mt-2">{children}</div>
      {error ? (
        <p role="alert" className="mt-1.5 text-[11.5px] text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const control =
  "min-h-[48px] w-full border border-border bg-card px-3 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:border-foreground focus:outline-none focus:ring-0";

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
              "min-h-[40px] border px-3 text-[12.5px] transition-colors",
              active
                ? "border-foreground bg-foreground text-primary-foreground"
                : "border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground",
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}