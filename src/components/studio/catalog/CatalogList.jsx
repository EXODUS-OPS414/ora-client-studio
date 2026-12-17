import { CATALOG_CATEGORIES, CATALOG_STATUSES, ladderLabel } from "@/lib/catalog";
import { formatDate } from "@/lib/format";
import { Button } from "@/components/workflow/ui";

const ORDER = ["approved", "sampling", "retired"];

function Row({ garment, onEdit, onStatus }) {
  const status = CATALOG_STATUSES[garment.status] ?? CATALOG_STATUSES.sampling;
  return (
    <li className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-4 py-4 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-2">
          <p className="text-[13px] font-medium">{garment.name}</p>
          <span className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">{CATALOG_CATEGORIES[garment.category] ?? garment.category}</span>
          <span className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">· {status.label}</span>
        </div>
        {garment.description ? <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{garment.description}</p> : null}
        <p className="mt-1.5 text-[12px] tabular-nums">
          {ladderLabel(garment) || "No price ladder yet"}
          {garment.margin_percent ? <span className="text-muted-foreground"> · {garment.margin_percent}% margin</span> : null}
        </p>
        {garment.supplier ? <p className="mt-1 text-[11px] text-muted-foreground">Source: {garment.supplier}</p> : null}
        {garment.status === "approved" && garment.sample_approved_at ? (
          <p className="mt-1 text-[11px] text-muted-foreground">Sampled and approved {formatDate(garment.sample_approved_at)}</p>
        ) : null}
        {garment.sample_notes ? <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Sample: {garment.sample_notes}</p> : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {garment.status !== "approved" ? (
          <Button variant="secondary" onClick={() => onStatus(garment, "approved")} className="min-h-[36px]">
            Approve
          </Button>
        ) : (
          <Button variant="quiet" onClick={() => onStatus(garment, "retired")}>
            Retire
          </Button>
        )}
        <Button variant="quiet" onClick={() => onEdit(garment)}>
          Edit
        </Button>
      </div>
    </li>
  );
}

export function CatalogList({ items, loading, onEdit, onStatus }) {
  if (loading && !items.length) {
    return (
      <div className="space-y-px border border-border bg-card">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-[92px] animate-pulse border-b border-border bg-background last:border-b-0" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="border border-border bg-card px-4 py-6">
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          No garments yet. Add the blanks you already use — the tee, the polo, the hoodie — with what you pay per piece at each quantity,
          and every quote can start from them instead of from scratch.
        </p>
      </div>
    );
  }

  const grouped = ORDER.map((status) => ({ status, rows: items.filter((item) => (item.status ?? "sampling") === status) })).filter(
    (group) => group.rows.length,
  );

  return (
    <div className="space-y-6">
      {grouped.map((group) => (
        <section key={group.status} className="border border-border bg-card">
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-[11px] uppercase tracking-[0.18em]">{CATALOG_STATUSES[group.status].label}</h2>
            <span className="text-[11px] text-muted-foreground">{CATALOG_STATUSES[group.status].hint}</span>
          </header>
          <ul>
            {group.rows.map((garment) => (
              <Row key={garment.id} garment={garment} onEdit={onEdit} onStatus={onStatus} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}