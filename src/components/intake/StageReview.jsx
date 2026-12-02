import { Pencil } from "lucide-react";
import { INVOLVEMENT_LABEL, PURPOSE_LABEL } from "@/lib/intakeOptions";

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 py-2">
      <dt className="text-[11.5px] uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
      <dd className="text-[13px] leading-relaxed text-foreground">{value}</dd>
    </div>
  );
}

function Section({ title, stage, onEdit, children }) {
  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h3 className="text-[12px] uppercase tracking-[0.18em] text-foreground">{title}</h3>
        <button
          type="button"
          onClick={() => onEdit(stage)}
          className="flex min-h-[32px] items-center gap-1.5 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
          Edit
        </button>
      </header>
      <dl className="divide-y divide-border px-4 py-1">{children}</dl>
    </section>
  );
}

export function StageReview({ draft, onEdit }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-[clamp(1.7rem,3vw,2.3rem)] leading-tight tracking-[-0.01em]">
          Review your project request.
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
          Edit anything that is not right. When you submit, the studio receives the full brief and a person reviews it.
        </p>
      </div>

      <Section title="Purpose" stage={1} onEdit={onEdit}>
        <Row label="Project" value={PURPOSE_LABEL[draft.purpose]} />
        <Row label="Involvement" value={INVOLVEMENT_LABEL[draft.involvement]} />
        <Row label="Name" value={draft.title} />
      </Section>

      <Section title="Direction" stage={2} onEdit={onEdit}>
        <Row label="Garments" value={draft.garment_categories.join(", ")} />
        <Row label="Quantity" value={draft.quantity_range} />
        <Row label="Timing" value={[draft.target_date, draft.date_flexibility].filter(Boolean).join(" · ")} />
        <Row label="Budget" value={draft.budget_range} />
        <Row label="Artwork" value={draft.artwork_status} />
        <Row label="Environment" value={draft.work_environment} />
        <Row label="Stage" value={draft.development_stage} />
        <Row label="Deliverables" value={draft.creative_deliverables.join(", ")} />
        <Row label="Intended use" value={draft.intended_use} />
        <Row label="Prior project" value={draft.reorder_reference} />
        <Row label="Notes" value={draft.description} />
        <Row label="Special requirements" value={draft.special_requirements} />
      </Section>

      <Section title="Contact" stage={3} onEdit={onEdit}>
        <Row label="Name" value={draft.client_name} />
        <Row label="Email" value={draft.client_email} />
        <Row label="Organization" value={draft.organization_name} />
        <Row label="Phone" value={draft.client_phone} />
        <Row label="Preferred" value={draft.preferred_contact} />
        <Row label="Website" value={draft.website} />
        <Row label="Files" value={draft.files.map((file) => file.file_name).join(", ")} />
      </Section>

      <div className="border border-border bg-background p-4">
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          This is a project request, not a binding order. Submitting does not create a charge or a production
          commitment. The studio reviews your brief, confirms scope and issues a quotation for your approval.
        </p>
      </div>
    </div>
  );
}