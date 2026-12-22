// Building blocks shared by the studio project page and the client portal, in the existing
// ORA style (bordered cards, small uppercase headers, square buttons).
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { currentPath } from "@/lib/authReturnTo";
import { useDraft } from "@/lib/useDraft";
import { Field, TextArea, TextInput } from "@/components/intake/fields";
import { cn } from "@/lib/utils";

export function Panel({ title, action, children, id, className }) {
  return (
    <section id={id} className={cn("scroll-mt-24 border border-border bg-card", className)} aria-label={typeof title === "string" ? title : undefined}>
      {title ? (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="text-[11px] uppercase tracking-[0.18em]">{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Empty({ children }) {
  return <p className="px-4 py-4 text-[12px] text-muted-foreground">{children}</p>;
}

export function Button({ children, pending, variant = "primary", className, ...props }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || pending}
      aria-busy={pending ? "true" : undefined}
      className={cn(
        "inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[12.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        variant === "primary" && "bg-foreground text-primary-foreground hover:bg-foreground/90",
        variant === "secondary" && "border border-border bg-card hover:border-foreground",
        variant === "danger" && "border border-destructive/50 text-destructive hover:bg-destructive/5",
        variant === "quiet" && "min-h-[36px] px-2 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline",
        className,
      )}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

// Shows why a command did not go through, and the way forward for each kind of failure.
export function ErrorNotice({ error, onRetry, onReload, className }) {
  if (!error || error.code === "busy") return null;
  return (
    <div role="alert" className={cn("flex flex-wrap items-start gap-3 border border-destructive/40 bg-destructive/5 p-3 text-[12.5px] text-destructive", className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 leading-relaxed">{error.message || "That did not work."}</p>
      {error.code === "stale" && onReload ? (
        <Button variant="secondary" onClick={onReload} className="min-h-[36px] text-foreground">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Load latest
        </Button>
      ) : null}
      {error.retryable && onRetry ? (
        <Button variant="secondary" onClick={onRetry} className="min-h-[36px] text-foreground">
          Try again
        </Button>
      ) : null}
      {error.code === "session" ? (
        <a href={`/login?returnTo=${encodeURIComponent(currentPath())}`} className="min-h-[36px] border border-border bg-card px-3 py-2 text-foreground">
          Sign in again
        </a>
      ) : null}
    </div>
  );
}

export const dateInputValue = (iso) => (iso ? String(iso).slice(0, 10) : "");
// A due date entered as a day means the end of that studio working day.
export const dueIso = (day) => (day ? `${day}T21:00:00.000Z` : "");
export const todayInput = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);

// A form for one command, built from a field list. Text is kept as a draft on this device until
// the command succeeds. fields: [{ name, label, type: text|textarea|date|day|datetime|checkbox|number|select,
// required, hint, options, defaultValue, showIf }]
export function ActionForm({ draftKey, fields, submitLabel, onSubmit, pending, error, onReload, onCancel, confirm, tone = "primary", hidden = {}, preview, assist }) {
  const initial = Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? (f.type === "checkbox" ? false : "")]));
  const [values, setValues, clearDraft, restored] = useDraft(draftKey, initial);
  const [confirmed, setConfirmed] = useState(false);
  const [missing, setMissing] = useState([]);
  const [assistPending, setAssistPending] = useState(false);
  const [assistError, setAssistError] = useState("");
  const formId = useId();
  const firstRef = useRef(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  useEffect(() => {
    if (error?.fields?.length) setMissing(error.fields);
  }, [error]);

  const set = (name, value) => setValues((prev) => ({ ...prev, [name]: value }));
  const visible = fields.filter((f) => !f.showIf || f.showIf(values));

  // Fills the form from the studio's own record. Whatever comes back stays editable text.
  const runAssist = async () => {
    if (assistPending) return;
    setAssistError("");
    setAssistPending(true);
    try {
      const draft = await assist.run(values);
      if (draft) setValues((prev) => ({ ...prev, ...draft }));
    } catch (err) {
      setAssistError(String(err?.message ?? err) || "The AI draft didn't come back. Try again.");
    } finally {
      setAssistPending(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const gaps = visible.filter((f) => f.required && (f.type === "checkbox" ? !values[f.name] : !String(values[f.name] ?? "").trim())).map((f) => f.name);
    setMissing(gaps);
    if (gaps.length) return;
    const input = { ...hidden };
    for (const f of visible) {
      const raw = values[f.name];
      if (f.type === "date") input[f.name] = raw ? dueIso(raw) : undefined;
      // "day": a calendar date sent as YYYY-MM-DD (promised dates, payment dates).
      else if (f.type === "day") input[f.name] = raw || undefined;
      // "datetime": a local date and time, sent as an exact instant.
      else if (f.type === "datetime") input[f.name] = raw ? new Date(raw).toISOString() : undefined;
      else if (f.type === "number") input[f.name] = raw === "" || raw === undefined ? undefined : Number(raw);
      else if (f.type === "checkbox") input[f.name] = !!raw;
      else input[f.name] = typeof raw === "string" ? raw.trim() : raw;
      if (input[f.name] === undefined || input[f.name] === "") delete input[f.name];
    }
    const result = await onSubmit(input);
    if (result?.ok) clearDraft(initial);
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-describedby={restored ? `${formId}-restored` : undefined} noValidate>
      {restored ? (
        <p id={`${formId}-restored`} className="text-[11px] text-muted-foreground">
          Restored your unsaved draft.
        </p>
      ) : null}
      {assist ? (
        <div className="space-y-1.5">
          <Button variant="secondary" pending={assistPending} onClick={runAssist} disabled={assistPending} className="min-h-[36px]">
            {assistPending ? null : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            {assist.label ?? "Draft with AI"}
          </Button>
          <p className="text-[11px] text-muted-foreground">{assist.hint ?? "Writes a first version you can edit."}</p>
          {assistError ? (
            <p role="alert" className="text-[11px] text-destructive">
              {assistError}
            </p>
          ) : null}
        </div>
      ) : null}
      {visible.map((f, index) => {
        const id = `${formId}-${f.name}`;
        const err = missing.includes(f.name) ? "Required." : "";
        const common = {
          id,
          ref: index === 0 ? firstRef : undefined,
          "aria-invalid": err ? "true" : undefined,
        };
        if (f.type === "checkbox") {
          return (
            <label key={f.name} htmlFor={id} className="flex min-h-[40px] items-start gap-3 text-[12.5px]">
              <input {...common} type="checkbox" checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} className="mt-1 h-4 w-4 accent-foreground" />
              <span>
                {f.label}
                {f.hint ? <span className="block text-[11px] text-muted-foreground">{f.hint}</span> : null}
                {err ? <span className="block text-[11px] text-destructive">{err}</span> : null}
              </span>
            </label>
          );
        }
        return (
          <Field key={f.name} id={id} label={f.label} hint={f.hint} required={f.required} error={err}>
            {f.type === "textarea" ? (
              <TextArea {...common} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} maxLength={f.max ?? 2000} className="min-h-[96px]" />
            ) : f.type === "select" ? (
              <select {...common} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} className="min-h-[48px] w-full appearance-none border border-border bg-card px-3 text-[15px] focus:border-foreground focus:outline-none">
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <TextInput
                {...common}
                type={f.type === "date" || f.type === "day" ? "date" : f.type === "datetime" ? "datetime-local" : f.type === "number" ? "number" : "text"}
                value={values[f.name] ?? ""}
                min={f.min}
                max={["date", "day", "datetime"].includes(f.type) ? undefined : f.maxValue}
                step={f.step}
                onChange={(e) => set(f.name, e.target.value)}
                maxLength={f.type === "text" || !f.type ? (f.max ?? 300) : undefined}
              />
            )}
          </Field>
        );
      })}
      {preview ? preview(values) : null}
      {confirm ? (
        <label className="flex min-h-[40px] items-start gap-3 text-[12.5px]">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 accent-foreground" />
          <span>{confirm}</span>
        </label>
      ) : null}
      <ErrorNotice error={error?.code === "missing_input" && error.fields?.length ? null : error} onRetry={() => firstRef.current?.form?.requestSubmit()} onReload={onReload} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={pending} disabled={!!confirm && !confirmed} variant={tone === "danger" ? "danger" : "primary"}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Close
          </Button>
        ) : null}
      </div>
    </form>
  );
}

// A command behind a button: the form opens in place, closes on success.
export function ActionToggle({ label, open, onOpenChange, children, variant = "secondary", id, disabled, hint }) {
  return (
    <div id={id} className="scroll-mt-24">
      {open ? (
        <div className="border border-border p-4">
          <p className="mb-3 text-[11px] uppercase tracking-[0.18em]">{label}</p>
          {children}
        </div>
      ) : (
        <div>
          <Button variant={variant} onClick={() => onOpenChange(true)} disabled={disabled} aria-expanded="false" className="w-full justify-between sm:w-auto">
            {label}
          </Button>
          {hint ? <p className="mt-1.5 text-[11px] text-muted-foreground">{hint}</p> : null}
        </div>
      )}
    </div>
  );
}

export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[11.5px] text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {item.to || item.href ? (
              item.href ? (
                <a href={item.href} className="underline-offset-4 hover:text-foreground hover:underline">
                  {item.label}
                </a>
              ) : (
                <Link to={item.to} params={item.params} search={item.search} className="underline-offset-4 hover:text-foreground hover:underline">
                  {item.label}
                </Link>
              )
            ) : (
              <span aria-current="page" className="text-foreground">
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Tabs as links: each tab has its own URL, so it survives a refresh, can be shared, and the
// browser's back button steps through them. Arrow keys move between tabs.
export function TabLinks({ tabs, current, linkProps, label, counts = {} }) {
  const refs = useRef([]);
  const onKeyDown = (event, index) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    refs.current[(index + step + tabs.length) % tabs.length]?.focus();
  };
  return (
    <nav aria-label={label} className="-mx-5 overflow-x-auto border-b border-border px-5 lg:mx-0 lg:px-0">
      <ul className="flex flex-wrap gap-x-1 gap-y-0">
        {tabs.map((tab, index) => {
          const active = tab.key === current;
          return (
            <li key={tab.key}>
              <Link
                ref={(el) => (refs.current[index] = el)}
                {...linkProps(tab.key)}
                aria-current={active ? "page" : undefined}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cn(
                  "inline-flex min-h-[44px] items-center gap-1.5 border-b-2 px-3 text-[12.5px] transition-colors",
                  active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
                {counts[tab.key] ? <span className="bg-foreground px-1.5 text-[10px] text-primary-foreground">{counts[tab.key]}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function KeyValue({ label, children }) {
  return (
    <div className="py-2">
      <dt className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-[13px] leading-relaxed">{children || <span className="text-muted-foreground">—</span>}</dd>
    </div>
  );
}

// Brings the element a link points at (#anchor or ?focus=) into view and outlines it briefly, so
// an email, alert or queue link lands on the exact item rather than the top of the page.
export function useLandOn(target, deps = []) {
  useEffect(() => {
    if (!target) return undefined;
    const el = document.getElementById(target);
    if (!el) return undefined;
    el.scrollIntoView({ block: "start" });
    el.classList.add("ring-1", "ring-foreground");
    const timer = setTimeout(() => el.classList.remove("ring-1", "ring-foreground"), 2500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ...deps]);
}
