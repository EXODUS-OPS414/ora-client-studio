import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  CATALOG_CATEGORIES,
  CATALOG_CATEGORY_KEYS,
  CATALOG_STATUSES,
  CATALOG_STATUS_KEYS,
  DECORATION_KEYS,
  DECORATION_METHODS,
  marginForTier,
  priceForTier,
} from "@/lib/catalog";
import { Field, TextArea, TextInput } from "@/components/intake/fields";
import { Button, ErrorNotice, Panel } from "@/components/workflow/ui";

const emptyTier = () => ({ min_qty: "", unit_cost: "", unit_price: "" });

const blank = (defaultMargin) => ({
  name: "",
  category: "tee",
  description: "",
  supplier: "",
  status: "approved",
  margin_percent: String(defaultMargin),
  lead_time_days: "",
  colors: "",
  sizes: "",
  decoration: [],
  notes: "",
  sample_notes: "",
  tiers: [emptyTier()],
});

const fromGarment = (garment, defaultMargin) => ({
  name: garment.name ?? "",
  category: garment.category ?? "tee",
  description: garment.description ?? "",
  supplier: garment.supplier ?? "",
  status: garment.status ?? "approved",
  margin_percent: String(garment.margin_percent ?? defaultMargin),
  lead_time_days: garment.lead_time_days === null || garment.lead_time_days === undefined ? "" : String(garment.lead_time_days),
  colors: (garment.colors ?? []).join(", "),
  sizes: (garment.sizes ?? []).join(", "),
  decoration: garment.decoration ?? [],
  notes: garment.notes ?? "",
  sample_notes: garment.sample_notes ?? "",
  tiers: garment.tiers?.length
    ? garment.tiers.map((tier) => ({ min_qty: String(tier.min_qty ?? ""), unit_cost: String(tier.unit_cost ?? ""), unit_price: tier.unit_price ? String(tier.unit_price) : "" }))
    : [emptyTier()],
});

const listFrom = (text) =>
  String(text ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function CatalogForm({ garment, defaultMargin, saving, error, onSave, onCancel }) {
  const [form, setForm] = useState(() => (garment ? fromGarment(garment, defaultMargin) : blank(defaultMargin)));
  const [missing, setMissing] = useState([]);
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setTier = (index, key, value) =>
    setForm((prev) => ({ ...prev, tiers: prev.tiers.map((tier, i) => (i === index ? { ...tier, [key]: value } : tier)) }));
  const margin = Number(form.margin_percent) || 0;

  const submit = (event) => {
    event.preventDefault();
    const tiers = form.tiers
      .filter((tier) => Number(tier.min_qty) > 0 && String(tier.unit_cost) !== "")
      .map((tier) => ({
        min_qty: Number(tier.min_qty),
        unit_cost: Number(tier.unit_cost) || 0,
        ...(String(tier.unit_price) !== "" ? { unit_price: Number(tier.unit_price) || 0 } : {}),
      }));
    const gaps = [];
    if (form.name.trim().length < 2) gaps.push("name");
    if (!tiers.length) gaps.push("tiers");
    setMissing(gaps);
    if (gaps.length) return;
    onSave({
      ...(garment?.id ? { id: garment.id } : {}),
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      supplier: form.supplier.trim(),
      status: form.status,
      colors: listFrom(form.colors),
      sizes: listFrom(form.sizes),
      decoration: form.decoration,
      margin_percent: margin,
      lead_time_days: form.lead_time_days === "" ? undefined : Number(form.lead_time_days),
      notes: form.notes.trim(),
      sample_notes: form.sample_notes.trim(),
      tiers,
    });
  };

  return (
    <Panel title={garment ? `Edit ${garment.name}` : "Add a garment"}>
      <form onSubmit={submit} className="space-y-4 p-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="g-name" label="Garment" required error={missing.includes("name") ? "Give it a name." : ""}>
            <TextInput id="g-name" value={form.name} onChange={set("name")} maxLength={120} placeholder="Heavyweight cotton tee" />
          </Field>
          <Field id="g-cat" label="Category">
            <select id="g-cat" value={form.category} onChange={set("category")} className="min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
              {CATALOG_CATEGORY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {CATALOG_CATEGORIES[key]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="g-desc" label="Quote description" hint="The line the client sees when this garment is chosen.">
          <TextArea id="g-desc" value={form.description} onChange={set("description")} maxLength={300} className="min-h-[64px]" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="g-supplier" label="Source" hint="Supplier or blank line.">
            <TextInput id="g-supplier" value={form.supplier} onChange={set("supplier")} maxLength={120} />
          </Field>
          <Field id="g-margin" label="Margin %" hint="Price is cost marked up to this margin, unless a tier sets its own price.">
            <TextInput id="g-margin" type="number" min="0" max="95" step="1" inputMode="decimal" value={form.margin_percent} onChange={set("margin_percent")} />
          </Field>
          <Field id="g-lead" label="Lead time (days)">
            <TextInput id="g-lead" type="number" min="0" step="1" inputMode="numeric" value={form.lead_time_days} onChange={set("lead_time_days")} />
          </Field>
        </div>

        <fieldset className="space-y-2 border border-border p-3">
          <legend className="px-1 text-[12.5px] font-medium">Price ladder</legend>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            One row per quantity break. The price rises as the quantity drops; leave the price blank to derive it from the margin.
          </p>
          <div className="space-y-2">
            {form.tiers.map((tier, index) => {
              const derived = priceForTier({ min_qty: Number(tier.min_qty) || 0, unit_cost: Number(tier.unit_cost) || 0, unit_price: tier.unit_price }, margin);
              const shown = marginForTier({ min_qty: Number(tier.min_qty) || 0, unit_cost: Number(tier.unit_cost) || 0, unit_price: tier.unit_price }, margin);
              return (
                <div key={index} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[110px_120px_120px_1fr_auto]">
                  <TextInput aria-label={`Tier ${index + 1} starts at`} type="number" min="1" inputMode="numeric" placeholder="Qty from" value={tier.min_qty} onChange={(e) => setTier(index, "min_qty", e.target.value)} />
                  <TextInput aria-label={`Tier ${index + 1} cost per piece`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Cost / piece" value={tier.unit_cost} onChange={(e) => setTier(index, "unit_cost", e.target.value)} />
                  <TextInput aria-label={`Tier ${index + 1} price per piece`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Price / piece" value={tier.unit_price} onChange={(e) => setTier(index, "unit_price", e.target.value)} />
                  <p className="text-[11.5px] tabular-nums text-muted-foreground">
                    {derived === null ? "—" : `$${derived.toFixed(2)} each${shown === null ? "" : ` · ${shown}% margin`}`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, tiers: prev.tiers.filter((_, i) => i !== index) }))}
                    aria-label={`Remove tier ${index + 1}`}
                    className="flex h-11 w-11 items-center justify-center border border-border text-muted-foreground hover:border-foreground hover:text-foreground"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
          {missing.includes("tiers") ? <p className="text-[11px] text-destructive">Add at least one quantity break with a cost.</p> : null}
          <Button variant="secondary" onClick={() => setForm((prev) => ({ ...prev, tiers: [...prev.tiers, emptyTier()] }))}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add a quantity break
          </Button>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="g-colors" label="Colours" hint="Separate with commas.">
            <TextInput id="g-colors" value={form.colors} onChange={set("colors")} maxLength={300} placeholder="Black, Cream, Charcoal" />
          </Field>
          <Field id="g-sizes" label="Sizes" hint="Separate with commas.">
            <TextInput id="g-sizes" value={form.sizes} onChange={set("sizes")} maxLength={200} placeholder="XS, S, M, L, XL, 2XL" />
          </Field>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-[12px] font-medium">Decoration it takes</legend>
          <div className="flex flex-wrap gap-3">
            {DECORATION_KEYS.map((key) => (
              <label key={key} className="flex min-h-[36px] items-center gap-2 text-[12.5px]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-foreground"
                  checked={form.decoration.includes(key)}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      decoration: e.target.checked ? [...prev.decoration, key] : prev.decoration.filter((item) => item !== key),
                    }))
                  }
                />
                {DECORATION_METHODS[key]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="g-status" label="Status" hint={CATALOG_STATUSES[form.status]?.hint}>
            <select id="g-status" value={form.status} onChange={set("status")} className="min-h-[48px] w-full border border-border bg-card px-3 text-[15px]">
              {CATALOG_STATUS_KEYS.map((key) => (
                <option key={key} value={key}>
                  {CATALOG_STATUSES[key].label}
                </option>
              ))}
            </select>
          </Field>
          <Field id="g-sample" label="Sample notes" hint="How it behaved in hand. Kept internal.">
            <TextInput id="g-sample" value={form.sample_notes} onChange={set("sample_notes")} maxLength={300} />
          </Field>
        </div>

        <Field id="g-notes" label="Internal notes" hint="Never shown to the client.">
          <TextArea id="g-notes" value={form.notes} onChange={set("notes")} maxLength={1000} className="min-h-[64px]" />
        </Field>

        <ErrorNotice error={error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" pending={saving}>
            {garment ? "Save garment" : "Add garment"}
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}