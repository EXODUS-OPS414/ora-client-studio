import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { studioUpdateSettings } from "@/lib/server-fns";
import { StudioShell } from "@/components/studio/StudioShell";
import { Field, TextArea, TextInput } from "@/components/intake/fields";

export const Route = createFileRoute("/_authed/studio/settings")({
  head: () => ({ meta: [{ title: "Studio settings — ORA command centre" }] }),
  component: StudioSettingsPage,
});

const DEFAULTS = {
  id: "",
  studio_email: "",
  default_owner_email: "",
  response_hours: 24,
  business_hours: "Monday to Friday, 9am – 5pm",
  intake_open: true,
  delivery_buffer_days: 14,
  intake_closed_message: "",
  default_deposit_percent: 50,
  target_gross_margin: 35,
  net_terms_enabled: true,
  studio_phone: "",
  guideline_embroidery: 12,
  guideline_printing: 24,
  guideline_dtf: 12,
  guideline_outerwear: 6,
  guideline_sample: 1,
  guideline_design: 0,
  consultation_enabled: false,
  consultation_duration_minutes: 30,
  consultation_buffer_minutes: 15,
  consultation_min_notice_hours: 24,
  consultation_horizon_days: 21,
  consultation_weekdays: "1,2,3,4,5",
  consultation_day_start: "09:00",
  consultation_day_end: "17:00",
  consultation_timezone: "America/New_York",
  consultation_invite_expiry_days: 14,
};

function StudioSettingsPage() {
  const { user } = Route.useRouteContext();
  const [form, setForm] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    base44.entities.StudioSetting.list()
      .then((rows) => {
        if (rows?.length) {
          setForm({
            ...DEFAULTS,
            ...rows[0],
            id: rows[0].id,
            consultation_weekdays: Array.isArray(rows[0].consultation_weekdays)
              ? rows[0].consultation_weekdays.join(",")
              : DEFAULTS.consultation_weekdays,
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await studioUpdateSettings({
        data: {
          id: form.id || undefined,
          studio_email: form.studio_email || "",
          default_owner_email: form.default_owner_email || "",
          response_hours: Number(form.response_hours) || 24,
          business_hours: form.business_hours || "",
          intake_open: !!form.intake_open,
          delivery_buffer_days: Number(form.delivery_buffer_days) || 0,
          intake_closed_message: form.intake_closed_message || "",
          default_deposit_percent: Math.min(100, Math.max(0, Number(form.default_deposit_percent) || 0)),
          target_gross_margin: Math.min(95, Math.max(0, Number(form.target_gross_margin) || 0)),
          net_terms_enabled: !!form.net_terms_enabled,
          studio_phone: form.studio_phone || "",
          guideline_embroidery: Number(form.guideline_embroidery) || 0,
          guideline_printing: Number(form.guideline_printing) || 0,
          guideline_dtf: Number(form.guideline_dtf) || 0,
          guideline_outerwear: Number(form.guideline_outerwear) || 0,
          guideline_sample: Number(form.guideline_sample) || 0,
          guideline_design: Number(form.guideline_design) || 0,
          consultation_enabled: !!form.consultation_enabled,
          consultation_duration_minutes: Number(form.consultation_duration_minutes) || 30,
          consultation_buffer_minutes: Number(form.consultation_buffer_minutes) || 0,
          consultation_min_notice_hours: Number(form.consultation_min_notice_hours) || 0,
          consultation_horizon_days: Number(form.consultation_horizon_days) || 21,
          consultation_weekdays: String(form.consultation_weekdays || "")
            .split(",")
            .map((day) => Number(day.trim()))
            .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6),
          consultation_day_start: form.consultation_day_start || "09:00",
          consultation_day_end: form.consultation_day_end || "17:00",
          consultation_timezone: form.consultation_timezone || "America/New_York",
          consultation_invite_expiry_days: Number(form.consultation_invite_expiry_days) || 14,
        },
      });
      toast.success("Studio settings saved");
    } catch (error) {
      toast.error(error?.message || "Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[820px] px-5 py-8 lg:px-8">
        <div className="border-b border-border pb-5">
          <p className="label-eyebrow">Settings</p>
          <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
            Studio operations.
          </h1>
          <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
            These values drive the intake, confirmation emails and response targets. Change them here — never in code.
          </p>
        </div>

        {loading ? (
          <div className="mt-6 h-64 animate-pulse border border-border bg-card" />
        ) : (
          <form onSubmit={save} className="mt-6 space-y-5 border border-border bg-card p-5 sm:p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="studio_email"
                label="Studio notification email"
                hint="New inquiry alerts and client messages are sent here."
              >
                <TextInput id="studio_email" type="email" value={form.studio_email} onChange={set("studio_email")} />
              </Field>
              <Field id="default_owner_email" label="Default project owner" hint="Assigned to every new inquiry.">
                <TextInput
                  id="default_owner_email"
                  type="email"
                  value={form.default_owner_email}
                  onChange={set("default_owner_email")}
                />
              </Field>
              <Field id="studio_phone" label="Studio phone (optional)" hint="Shown to clients who prefer to talk it through.">
                <TextInput id="studio_phone" type="tel" value={form.studio_phone} onChange={set("studio_phone")} />
              </Field>
              <Field id="response_hours" label="Response target (business hours)">
                <TextInput
                  id="response_hours"
                  type="number"
                  min="1"
                  max="240"
                  value={form.response_hours}
                  onChange={set("response_hours")}
                />
              </Field>
              <Field id="delivery_buffer_days" label="Standard production buffer (days)">
                <TextInput
                  id="delivery_buffer_days"
                  type="number"
                  min="0"
                  max="180"
                  value={form.delivery_buffer_days}
                  onChange={set("delivery_buffer_days")}
                />
              </Field>
            </div>

            <Field id="business_hours" label="Business hours">
              <TextInput id="business_hours" value={form.business_hours} onChange={set("business_hours")} />
            </Field>

            <div className="flex items-start gap-3 border border-border p-4">
              <input
                id="intake_open"
                type="checkbox"
                checked={!!form.intake_open}
                onChange={set("intake_open")}
                className="mt-0.5 h-4 w-4 accent-foreground"
              />
              <div>
                <label htmlFor="intake_open" className="text-[12.5px] font-medium">
                  Intake open
                </label>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                  When closed, the intake page explains the pause and offers a direct message instead. Existing projects
                  are unaffected.
                </p>
              </div>
            </div>

            <Field id="intake_closed_message" label="Message shown while intake is closed">
              <TextArea
                id="intake_closed_message"
                value={form.intake_closed_message}
                onChange={set("intake_closed_message")}
                className="min-h-[88px]"
                placeholder="We are at capacity for new programs until March. Send a message and we will reply personally."
              />
            </Field>

            <fieldset className="space-y-4 border border-border p-4">
              <legend className="px-1 text-[12.5px] font-medium">Payment policy</legend>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="default_deposit_percent" label="Standard deposit (%)" hint="Asked before production. The balance is due before shipping or pickup.">
                  <TextInput id="default_deposit_percent" type="number" min="0" max="100" value={form.default_deposit_percent} onChange={set("default_deposit_percent")} />
                </Field>
                <Field id="target_gross_margin" label="Target gross margin (%)" hint="Internal. Quotes and projects below it ask for an explanation.">
                  <TextInput id="target_gross_margin" type="number" min="0" max="95" value={form.target_gross_margin} onChange={set("target_gross_margin")} />
                </Field>
              </div>
              <div className="flex items-start gap-3">
                <input id="net_terms_enabled" type="checkbox" checked={!!form.net_terms_enabled} onChange={set("net_terms_enabled")} className="mt-0.5 h-4 w-4 accent-foreground" />
                <div>
                  <label htmlFor="net_terms_enabled" className="text-[12.5px] font-medium">
                    Allow Net 15 / Net 30 by approval
                  </label>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    Credit terms are never automatic, for schools and organizations included: each one is approved on its quote with a reason. Switch off to refuse them altogether.
                  </p>
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-4 border border-border p-4">
              <legend className="px-1 text-[12.5px] font-medium">Production guidelines</legend>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Piece counts the intake uses to qualify a request. They guide review only — no request is ever refused
                automatically, and nothing here is shown to clients. The numbers are provisional until you confirm them
                against your suppliers' real minimums.
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="guideline_embroidery" label="Standard embroidery (pieces)">
                  <TextInput id="guideline_embroidery" type="number" min="0" max="1000" value={form.guideline_embroidery} onChange={set("guideline_embroidery")} />
                </Field>
                <Field id="guideline_printing" label="Screen printing (pieces)" hint="Per design. Used until a printing method is confirmed.">
                  <TextInput id="guideline_printing" type="number" min="0" max="1000" value={form.guideline_printing} onChange={set("guideline_printing")} />
                </Field>
                <Field id="guideline_dtf" label="DTF printing (pieces)" hint="Separate setup from screen printing.">
                  <TextInput id="guideline_dtf" type="number" min="0" max="1000" value={form.guideline_dtf} onChange={set("guideline_dtf")} />
                </Field>
                <Field id="guideline_outerwear" label="Premium outerwear (pieces)" hint="Subject to review.">
                  <TextInput id="guideline_outerwear" type="number" min="0" max="1000" value={form.guideline_outerwear} onChange={set("guideline_outerwear")} />
                </Field>
                <Field id="guideline_sample" label="Sample development (pieces)">
                  <TextInput id="guideline_sample" type="number" min="0" max="1000" value={form.guideline_sample} onChange={set("guideline_sample")} />
                </Field>
                <Field id="guideline_design" label="Creative design only (pieces)">
                  <TextInput id="guideline_design" type="number" min="0" max="1000" value={form.guideline_design} onChange={set("guideline_design")} />
                </Field>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Custom garment manufacturing and existing-client replenishment stay supplier-dependent and are always
                reviewed by a person.
              </p>
            </fieldset>

            <fieldset className="space-y-4 border border-border p-4">
              <legend className="px-1 text-[12.5px] font-medium">Consultation booking</legend>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Draft defaults. A booking link offers only the times the studio calendar actually leaves free. Nothing reaches a client
                until you switch this on and create a link on a project, so confirm these against your real availability first.
              </p>
              <div className="flex items-start gap-3">
                <input id="consultation_enabled" type="checkbox" checked={!!form.consultation_enabled} onChange={set("consultation_enabled")} className="mt-0.5 h-4 w-4 accent-foreground" />
                <div>
                  <label htmlFor="consultation_enabled" className="text-[12.5px] font-medium">
                    Offer consultation times
                  </label>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    Off by default. While off no booking link is created, and an existing link tells the client booking is not open.
                  </p>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="consultation_duration_minutes" label="Length (minutes)">
                  <TextInput id="consultation_duration_minutes" type="number" min="10" max="240" value={form.consultation_duration_minutes} onChange={set("consultation_duration_minutes")} />
                </Field>
                <Field id="consultation_buffer_minutes" label="Buffer between appointments (minutes)">
                  <TextInput id="consultation_buffer_minutes" type="number" min="0" max="120" value={form.consultation_buffer_minutes} onChange={set("consultation_buffer_minutes")} />
                </Field>
                <Field id="consultation_min_notice_hours" label="Minimum notice (hours)">
                  <TextInput id="consultation_min_notice_hours" type="number" min="0" max="336" value={form.consultation_min_notice_hours} onChange={set("consultation_min_notice_hours")} />
                </Field>
                <Field id="consultation_horizon_days" label="Book up to (days ahead)">
                  <TextInput id="consultation_horizon_days" type="number" min="1" max="90" value={form.consultation_horizon_days} onChange={set("consultation_horizon_days")} />
                </Field>
                <Field id="consultation_day_start" label="Earliest start" hint="24-hour, studio local time.">
                  <TextInput id="consultation_day_start" type="time" value={form.consultation_day_start} onChange={set("consultation_day_start")} />
                </Field>
                <Field id="consultation_day_end" label="Latest end" hint="24-hour, studio local time.">
                  <TextInput id="consultation_day_end" type="time" value={form.consultation_day_end} onChange={set("consultation_day_end")} />
                </Field>
                <Field id="consultation_weekdays" label="Days offered" hint="0 = Sunday, 1 = Monday … 6 = Saturday.">
                  <TextInput id="consultation_weekdays" value={form.consultation_weekdays} onChange={set("consultation_weekdays")} />
                </Field>
                <Field id="consultation_timezone" label="Studio timezone" hint="IANA name, e.g. America/New_York.">
                  <TextInput id="consultation_timezone" value={form.consultation_timezone} onChange={set("consultation_timezone")} />
                </Field>
                <Field id="consultation_invite_expiry_days" label="Booking link valid for (days)">
                  <TextInput id="consultation_invite_expiry_days" type="number" min="1" max="60" value={form.consultation_invite_expiry_days} onChange={set("consultation_invite_expiry_days")} />
                </Field>
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 bg-foreground px-6 text-[12.5px] font-medium text-primary-foreground disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {saving ? "Saving…" : "Save settings"}
            </button>
          </form>
        )}
      </div>
    </StudioShell>
  );
}