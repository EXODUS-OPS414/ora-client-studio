import { AVENUES, DEADLINE_KINDS, PROJECT_TYPE_LABEL, SERVICE_LABEL, quantityLabel } from "./content";
import { parseQuantity } from "./schema";

const dayLabel = (day) =>
  day
    ? new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : "";

/**
 * The "Your Project" rail: only what has actually been answered, in the order the visitor gave it.
 * Computed from the draft itself — never a second stored copy — so Change, Edit, Back and a restored
 * draft all read the same, and contact details never appear in it.
 */
export function projectSummary(draft) {
  const quantity = quantityLabel({
    quantity_exact: parseQuantity(draft.quantity_exact),
    quantity_undecided: draft.quantity_undecided,
    quantity_band: draft.quantity_band,
  });

  const timing = draft.deadline_kind
    ? draft.deadline_kind === "fixed_date"
      ? dayLabel(draft.requested_date)
      : DEADLINE_KINDS.find((kind) => kind.value === draft.deadline_kind)?.label ?? ""
    : "";

  return [
    draft.avenue
      ? { label: "Service", value: AVENUES.find((avenue) => avenue.value === draft.avenue)?.label ?? "" }
      : null,
    draft.project_type ? { label: "Purpose", value: PROJECT_TYPE_LABEL[draft.project_type] ?? "" } : null,
    draft.garments.length ? { label: "Garments", value: draft.garments.join(", ") } : null,
    quantity ? { label: "Quantity", value: quantity } : null,
    draft.services.length
      ? { label: "Services", value: draft.services.map((service) => SERVICE_LABEL[service]).filter(Boolean).join(", ") }
      : null,
    timing ? { label: "Timing", value: timing } : null,
  ].filter((row) => row && row.value);
}