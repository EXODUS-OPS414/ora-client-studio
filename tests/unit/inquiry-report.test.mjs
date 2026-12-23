import { test } from "node:test";
import assert from "node:assert/strict";
import { inquiryCohort, inquiryReport } from "../../src/lib/inquiry-report.js";

test("website inquiry reporting excludes old and repeat orders and counts each inquiry once", () => {
  const now = Date.now();
  const p = { id: "1", intake_seconds: 65, submitted_at: new Date(now).toISOString(), paid_total: 20, qualification: "ready_for_quote_review" };
  const group = inquiryCohort([p, { ...p, id: "2", idempotency_key: "reorder-x" }, { ...p, id: "3", submitted_at: "2000-01-01" }, { ...p, id: "4", intake_seconds: null }], now);
  const q = { project_id: p.id, sent_at: p.submitted_at };
  assert.deepEqual(inquiryReport(group, [q, { ...q, response: "approved" }]), { total: 1, ready: 1, quoted: 1, approved: 1, paid: 1, failed: 0 });
  assert.equal(inquiryReport(group, null).quoted, null);
  assert.equal(inquiryReport([], []).total, 0);
});
