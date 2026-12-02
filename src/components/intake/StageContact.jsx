import { PREFERRED_CONTACT } from "@/lib/intakeOptions";
import { Field, SelectField, TextInput } from "@/components/intake/fields";
import { FileField } from "@/components/intake/FileField";

export function StageContact({ draft, update, errors, user }) {
  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight tracking-[-0.01em]">
          Who are we speaking with?
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
          Only your name and email are required. Everything else helps us prepare, but none of it blocks you.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="client_name" label="Full name" required optionalLabel="" error={errors.client_name}>
          <TextInput
            id="client_name"
            autoComplete="name"
            value={draft.client_name}
            onChange={(event) => update({ client_name: event.target.value })}
          />
        </Field>
        <Field id="client_email" label="Email address" required optionalLabel="" error={errors.client_email}>
          <TextInput
            id="client_email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={draft.client_email}
            onChange={(event) => update({ client_email: event.target.value })}
          />
        </Field>
        <Field id="organization_name" label="Organization or brand">
          <TextInput
            id="organization_name"
            autoComplete="organization"
            value={draft.organization_name}
            onChange={(event) => update({ organization_name: event.target.value })}
          />
        </Field>
        <Field id="client_phone" label="Phone">
          <TextInput
            id="client_phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={draft.client_phone}
            onChange={(event) => update({ client_phone: event.target.value })}
          />
        </Field>
        <Field id="preferred_contact" label="Preferred contact">
          <SelectField
            id="preferred_contact"
            value={draft.preferred_contact}
            onChange={(event) => update({ preferred_contact: event.target.value })}
            options={PREFERRED_CONTACT}
            placeholder="No preference"
          />
        </Field>
        <Field id="website" label="Website or social">
          <TextInput
            id="website"
            value={draft.website}
            onChange={(event) => update({ website: event.target.value })}
            placeholder="bravocleaning.com"
          />
        </Field>
      </div>

      <div>
        <p className="label-eyebrow">Logo, artwork or inspiration</p>
        <p className="mb-3 mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
          Not required. If you have nothing production-ready, we will work with what you have.
        </p>
        <FileField files={draft.files} onChange={(next) => update({ files: next })} />
      </div>

      {user ? (
        <p className="text-[11.5px] text-muted-foreground">
          Signed in as {user.email}. This project will appear in your client portal.
        </p>
      ) : (
        <p className="text-[11.5px] text-muted-foreground">
          You do not need an account to submit. After submitting you can create one with this email to follow the project.
        </p>
      )}
    </div>
  );
}