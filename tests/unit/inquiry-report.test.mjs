import { test } from "node:test";
import assert from "node:assert/strict";
import { inquiryCohort, inquiryReport, intakeTiming } from "../../src/lib/inquiry-report.js";

test("website inquiry reporting excludes old and repeat orders and counts each inquiry once", () => {
  const now = Date.now();
  const p = { id: "1", intake_seconds: 65, submitted_at: new Date(now).toISOString(), paid_total: 20, qualification: "ready_for_quote_review" };
  const group = inquiryCohort([p, { ...p, id: "2", idempotency_key: "reorder-x" }, { ...p, id: "3", submitted_at: "2000-01-01" }, { ...p, id: "4", intake_seconds: null }], now);
  const q = { project_id: p.id, sent_at: p.submitted_at };
  assert.deepEqual(inquiryReport(group, [q, { ...q, response: "approved" }]), { total: 1, ready: 1, quoted: 1, approved: 1, paid: 1, failed: 0 });
  assert.equal(inquiryReport(group, null).quoted, null);
  assert.equal(inquiryReport([], []).total, 0);
});

test("intake timing uses the 90 second boundary and median of valid submissions", () => {
  const timed = (values) => intakeTiming(values.map((intake_seconds) => ({ intake_seconds })));
  assert.equal(timed([null, 0]), null);
  assert.deepEqual(timed([150, 30, 90, 120, null]), { measured: 4, withinTarget: 2, median: 105 });
  assert.equal(timed([12, 91, 86400]).median, 91);
});

import { followUpList, campaignResults } from "../../src/lib/inquiry-report.js";
import { campaignLabel, campaignFromSearch } from "../../src/lib/campaign.js";

test("open follow-ups prioritize delivery problems and overdue requests without exposing contact details", () => {
  const row = { project_code: "A", status: "scope_review", client_email: "test@example.test", next_action_due: "2026-12-10" };
  const result = followUpList([row, { ...row, project_code: "B", next_action_due: "2026-12-01", preferred_contact: "Phone" },
    { ...row, project_code: "C", email_status: "failed" }, { ...row, archived_at: "2026-11-01" },
    ...["completed","cancelled","on_hold","production"].map(status => ({ ...row, status }))], Date.parse("2026-12-05"));
  assert.deepEqual(result.map(x=>x.code), ["C","B","A"]);
  assert.ok(result[1].callback && result[1].overdue);
  assert.equal(result[0].client_email, undefined);
});

test("campaign reporting counts unique inquiries and keeps unknown results separate", () => {
  const label = campaignFromSearch("?utm_source=Instagram&utm_medium=social&utm_campaign=launch-01&email=private");
  assert.equal(label, "instagram/social/launch-01");
  assert.equal(campaignLabel("bad@example.com/social/test"), "");
  assert.equal(campaignFromSearch("?utm_source=1234567890"), "");
  const projects = [{ id: "1", inquiry_campaign: label, paid_total: 10 }, {id:"2"}];
  const quote = { project_id: "1", sent_at: "2026-12-10", response: "approved" };
  const results = campaignResults(projects,[quote,quote]);
  assert.deepEqual(results[0], { label, total:1, quoted:1, approved:1, paid:1 });
  assert.equal(results[1].label,"Untagged");
  assert.equal(campaignResults(projects,null)[0].quoted,null);
});
