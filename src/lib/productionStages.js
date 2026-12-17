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

// The columns of the studio production board, in the order work moves through them. A column is a
// drop target when it is a stage a piece can actually be in; delivery and hold are set by the
// project's own actions, so they are shown but not dropped into.
export const BOARD_COLUMNS = [
  { key: "in_studio", label: "In studio", hint: "Intake, quoting and prep", droppable: true },
  { key: "artwork_prep", label: "Artwork prep", hint: "Files, proofs and approval", droppable: true },
  { key: "in_production", label: "In production", hint: "Decorating and assembly", droppable: true },
  { key: "quality_check", label: "Quality check", hint: "Inspection before release", droppable: true },
  { key: "delivery", label: "Delivery", hint: "Shipping or pickup", droppable: false },
  { key: "on_hold", label: "On hold", hint: "Waiting on something", droppable: false },
];

const STATUS_STAGE = {
  inquiry_received: "in_studio",
  scope_review: "in_studio",
  quote_issued: "in_studio",
  quote_accepted: "in_studio",
  payment_satisfied: "in_studio",
  creative_development: "artwork_prep",
  client_approval: "artwork_prep",
  production_authorized: "in_production",
  production: "in_production",
  quality_inspection: "quality_check",
  delivery: "delivery",
};

const ITEM_STAGES = ["in_studio", "artwork_prep", "in_production", "quality_check"];

/**
 * Where a project's work currently sits: the earliest stage that still has pieces in it, so a job
 * blocked in artwork prep cannot look finished because other pieces are already in production.
 */
export function stageForProject(project) {
  if (project.status === "on_hold") return "on_hold";
  const counts = project.counts ?? {};
  const remaining = ITEM_STAGES.filter((stage) => Number(counts[stage] ?? 0) > 0);
  if (remaining.length) return remaining[0];
  return STATUS_STAGE[project.status] ?? "in_studio";
}