import { Check, Phone } from "lucide-react";
import { TextField } from "@/components/landing/primitives";
import { cn } from "@/lib/utils";
import { CONNECT_COPY } from "@/features/intake/content";
import { effectiveAudience, orgNameChapter } from "@/features/intake/schema";

const choice = (active) =>
  cn(
    "inline-flex min-h-[46px] items-center gap-2 rounded-ora-field border px-4 text-[14px] transition-colors duration-ora-fast",
    active
      ? "border-ora-champagne bg-ora-raised text-ora-text"
      : "border-ora-line-strong/70 bg-ora-field text-ora-muted hover:border-ora-champagne/60 hover:bg-ora-raised/40",
  );

/** The same check mark the tiles use, holding its box so the pill never changes width. */
function ChoiceMark({ active }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-3.5 w-3.5 shrink-0 items-center justify-center transition-opacity duration-ora-fast",
        active ? "opacity-100" : "opacity-0",
      )}
    >
      <Check className="h-3.5 w-3.5 text-ora-champagne" strokeWidth={2.25} />
    </span>
  );
}

/** Chapter III: where we reply, how to reach you, and the read-back before sending. */
export function ChapterConnect({ draft, errors, copy = CONNECT_COPY, review, onChange, onHoneypot, studioPhone }) {
  const orgHere = orgNameChapter(draft) === 2;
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
        {orgHere ? (
          <TextField
            id="q-organization_name"
            label="Organization or brand name"
            optional={effectiveAudience(draft) === "brand"}
            placeholder="e.g. Lakeside Hockey Association"
            autoComplete="organization"
            value={draft.organization_name}
            error={errors.organization_name}
            onChange={(event) => onChange({ organization_name: event.target.value })}
          />
        ) : null}
        <TextField
          id="q-email"
          label={copy.emailLabel}
          hint={copy.emailHint}
          placeholder={copy.emailPlaceholder}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          value={draft.email}
          error={errors.email}
          onChange={(event) => onChange({ email: event.target.value })}
        />
      </div>

      <fieldset className="min-w-0">
        <legend className="text-[12px] uppercase tracking-ora-label text-ora-champagne">How should we reply?</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={choice(draft.preferred_contact === "email")} onClick={() => onChange({ preferred_contact: "email", phone: "" })} aria-pressed={draft.preferred_contact === "email"}>
            <ChoiceMark active={draft.preferred_contact === "email"} />
            By email
          </button>
          <button type="button" className={choice(draft.preferred_contact === "phone")} onClick={() => onChange({ preferred_contact: "phone" })} aria-pressed={draft.preferred_contact === "phone"}>
            <ChoiceMark active={draft.preferred_contact === "phone"} />
            Call me
          </button>
        </div>
        <p className="mt-3 max-w-[62ch] text-[14px] font-light leading-relaxed text-ora-muted">
          {draft.preferred_contact === "phone" ? "We’ll email your reference and call to discuss your project." : copy.phoneAssist}
          {studioPhone ? (
            <a href={`tel:${studioPhone}`} className="ml-1 inline-flex items-center gap-1.5 text-ora-text underline decoration-ora-champagne decoration-2 underline-offset-4">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              {studioPhone}
            </a>
          ) : null}
        </p>
        {draft.preferred_contact === "phone" && (
          <div className="mt-5 max-w-md">
            <TextField
              id="q-phone"
              label={copy.phoneLabel}
              hint="Required for us to call you."
              aria-required={draft.preferred_contact === "phone"}
              placeholder={copy.phonePlaceholder}
              type="tel"
              autoComplete="tel"
              value={draft.phone}
              error={errors.phone}
              onChange={(event) => onChange({ phone: event.target.value })}
            />
          </div>
        )}
      </fieldset>

      {/* Bots fill every field; people never see this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Company website
          <input type="text" tabIndex={-1} autoComplete="off" onChange={(event) => onHoneypot(event.target.value)} />
        </label>
      </div>

      {review}

      <div className="max-w-[62ch] space-y-2">
        <p className="text-[14px] font-light leading-relaxed text-ora-text/90">{copy.consent}</p>
        <p className="text-[13.5px] font-light leading-relaxed text-ora-muted">{copy.submitNote}</p>
      </div>
    </div>
  );
}