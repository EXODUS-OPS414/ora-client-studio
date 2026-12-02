// Detailed production stages for every item on a project.
export const PRODUCTION_STAGES = [
  { value: "in_studio", label: "In studio", short: "Studio" },
  { value: "artwork_prep", label: "Artwork prep", short: "Artwork" },
  { value: "in_production", label: "In production", short: "Production" },
  { value: "quality_check", label: "Quality check", short: "QC" },
  { value: "completed", label: "Completed", short: "Done" },
];

export const STAGE_LABEL = Object.fromEntries(PRODUCTION_STAGES.map((stage) => [stage.value, stage.label]));

export const STAGE_INDEX = Object.fromEntries(PRODUCTION_STAGES.map((stage, index) => [stage.value, index]));

// The three headline numbers the studio tracks.
export function stageTotals(items) {
  const totals = { in_studio: 0, artwork_prep: 0, in_production: 0, quality_check: 0, completed: 0, total: 0 };
  for (const item of items ?? []) {
    const quantity = Number(item.quantity) || 0;
    if (totals[item.stage] !== undefined) totals[item.stage] += quantity;
    totals.total += quantity;
  }
  return totals;
}

export const WHITEBOARD_KINDS = [
  { value: "concept", label: "Concept" },
  { value: "sketch", label: "Sketch" },
  { value: "mockup", label: "Mockup" },
  { value: "note", label: "Note" },
  { value: "idea", label: "Idea" },
];

export const WHITEBOARD_KIND_LABEL = Object.fromEntries(WHITEBOARD_KINDS.map((kind) => [kind.value, kind.label]));