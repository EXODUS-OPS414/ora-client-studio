// Which date a project's milestone uses, and what that date actually is. Shared by the server
// (calendar sync, dashboard summaries) and the UI, so a label can never drift from the date it
// describes.

const DAY = /^(\d{4}-\d{2}-\d{2})/;

export const dayOf = (value) => {
  const match = DAY.exec(String(value ?? ""));
  return match ? match[1] : "";
};

/**
 * The three dates a project can carry, in the order the calendar uses them, with what each one
 * means. Only the promised date is a commitment; the other two are an estimate and a wish.
 */
export const DEADLINE_KIND = {
  promised: { label: "Promised delivery", note: "Confirmed with the client", source: "confirmed_delivery" },
  expected: { label: "Expected ready", note: "Studio estimate, not yet promised", source: "expected_ship_date" },
  requested: { label: "Requested delivery", note: "Client's preference, not yet confirmed", source: "target_date" },
};

export const DEADLINE_KINDS = ["promised", "expected", "requested"];

/** Every date this project carries, in precedence order — the fallback chain when one is cleared. */
export function deadlineChain(project) {
  return DEADLINE_KINDS.map((kind) => ({ kind, day: dayOf(project?.[DEADLINE_KIND[kind].source]) })).filter((entry) => entry.day);
}

/** The date the calendar should hold: the promise, then the estimate, then the client's request. */
export function deadlineOf(project) {
  const [first] = deadlineChain(project);
  if (!first) return null;
  const { label, note } = DEADLINE_KIND[first.kind];
  return { ...first, label, note };
}

export const deadlineLabel = (kind) => DEADLINE_KIND[kind]?.label ?? "";
export const deadlineNote = (kind) => DEADLINE_KIND[kind]?.note ?? "";