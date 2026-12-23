import { campaignLabel } from "./campaign.js";
// Aggregate existing records only. Quote revisions count once per inquiry.
export function inquiryCohort(projects, now = Date.now()) {
  return projects.filter((p) => {
    const age = now - Date.parse(p.submitted_at);
    return p.id && p.intake_seconds != null && !p.idempotency_key?.startsWith("reorder-") &&
      age >= 0 && age < 30 * 86400000;
  });
}

export function inquiryReport(cohort, quotes) {
  const sent = new Set();
  const approved = new Set();
  for (const q of quotes ?? []) {
    if (q.sent_at) sent.add(q.project_id);
    if (q.response === "approved") approved.add(q.project_id);
  }
  const count = (predicate) => cohort.filter(predicate).length;
  return {
    total: cohort.length,
    ready: count((p) => p.qualification === "ready_for_quote_review"),
    quoted: quotes ? count((p) => sent.has(p.id)) : null,
    approved: quotes ? count((p) => approved.has(p.id)) : null,
    paid: count((p) => Number(p.paid_total) > 0),
    failed: count((p) => p.client_email && p.email_status === "failed"),
  };
}

export function intakeTiming(cohort) {
  const times = cohort.map((p) => p.intake_seconds)
    .filter((s) => Number.isFinite(s) && s > 0).sort((a,b) => a - b);
  const n = times.length;
  if (!n) return null;
  return {
    measured: n,
    withinTarget: times.filter((t) => t <= 90).length,
    median: Math.round((times[Math.floor((n-1)/2)] + times[Math.floor(n/2)]) / 2),
  };
}

// Outstanding initial reviews first, followed by scope work. Never include closed or held records.
export function followUpList(projects, now = Date.now()) {
  return projects.filter((p) => p.project_code && !p.archived_at && ["inquiry_received", "scope_review"].includes(p.status))
    .map((p) => {
      const due = Date.parse(p.next_action_due);
      return {
        code: p.project_code,
        stage: p.status === "inquiry_received" ? "First review" : "Scope review",
        due: Number.isFinite(due) ? due : null,
        overdue: Number.isFinite(due) && due <= now,
        callback: p.preferred_contact === "Phone",
        failed: Boolean(p.client_email && p.email_status === "failed"),
      };
    })
    .sort((a, b) => Number(b.failed) - Number(a.failed) || Number(b.overdue) - Number(a.overdue) || (a.due ?? Infinity) - (b.due ?? Infinity));
}

export function campaignResults(cohort, quotes) {
  const groups = new Map();
  for (const project of cohort) {
    const label = campaignLabel(project.inquiry_campaign) || "Untagged";
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(project);
  }
  return Array.from(groups, ([label, records]) => {
    const { total, quoted, approved, paid } = inquiryReport(records, quotes);
    return { label, total, quoted, approved, paid };
  }).sort((a,b) => b.paid - a.paid || b.total - a.total);
}
