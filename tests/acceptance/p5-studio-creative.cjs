// Phase 5: payment → start creative → concurrent edit from a stale second tab → upload proof (internal) → send for approval.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "5 studio creative";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a; const vp = { viewport: { width: 1440, height: 900 } };
  const { page, origin } = await L.signIn(b, "admin", vp); const log = L.watch(page);
  const { page: p2 } = await L.signIn(b, "admin", vp);
  await L.go(page, origin, `/studio/projects/${A}?tab=payments`);
  L.check(P, "Payments tab shows the $175 deposit due", /175\.00/.test(await L.text(page, "#balance")), (await L.text(page, "#balance")).slice(0, 200));
  const pay = await L.act(page, "Record payment received", { "Amount received (USD)": "175", "Reference": `QA-DEP-${A}` });
  L.check(P, "Deposit recorded in the ledger", pay.ok, pay.error);
  const st = await L.until(page, /PAYMENT REQUIREMENTS SATISFIED/i); L.check(P, "Status shows payment satisfied", st >= 0, st);
  L.check(P, "Ledger lists the deposit with its reference", new RegExp(`QA-DEP-${A}`).test(await L.text(page, "#ledger")));
  const dup = await L.act(page, "Record payment received", { "Amount received (USD)": "175", "Reference": `qa-dep-${A}` });
  L.check(P, "Same amount and reference again is stopped as a possible duplicate", !dup.ok && /already recorded/i.test(dup.error), dup.error.replace(/\s+/g, " ").slice(0, 160));
  await page.keyboard.press("Escape").catch(() => {});
  await L.go(page, origin, `/studio/projects/${A}`); await L.go(p2, origin, `/studio/projects/${A}`);
  const cr = await L.act(page, "Start creative development", { "Next action": "First concepts to the client" });
  L.check(P, "Creative started", cr.ok, cr.error); const cs = await L.until(page, /Next: First concepts to the client/); L.check(P, "Page shows creative stage", cs >= 0);
  // Second tab still has the old version: its action must be refused as stale, not silently overwrite.
  const stale = await L.act(p2, "Change next action, owner or notes", { "Next action": "QA stale write from tab 2" });
  L.check(P, "Concurrent edit from a stale tab is refused with a reload option", !stale.ok && /changed|latest|someone else|updated/i.test(stale.error), stale.error.replace(/\s+/g, " ").slice(0, 160));
  const lb = p2.getByRole("button", { name: /Load latest/i }).first();
  if (await lb.isVisible().catch(() => false)) { await lb.click(); const ok2 = await L.until(p2, /Next: First concepts to the client/); L.check(P, "Load latest refreshes the stale tab", ok2 >= 0, ok2); }
  await L.go(page, origin, `/studio/projects/${A}?tab=files`);
  await page.locator("#studio-files input[type=file]").setInputFiles(L.FIX + "live-test-artwork.jpg");
  const up = await L.until(page, /live-test-artwork\.jpg/, 60000); L.check(P, "Studio proof uploaded (internal by default)", up >= 0 && /Internal/.test(await L.text(page, "#studio-files")), (await L.text(page, "#studio-files")).slice(0, 160));
  await L.go(page, origin, `/studio/projects/${A}?tab=approvals`); await L.until(page, /Files to send/i);
  await page.locator("#action-request_artwork_approval input[type=checkbox]").first().check();
  await page.locator("#artwork-note").fill("QA: first concept, front print.");
  await page.getByRole("button", { name: "Send for approval", exact: true }).click();
  const sent = await L.until(page, /Awaiting|waiting on the client|ARTWORK APPROVAL|pending/i, 40000); L.check(P, "Artwork sent for approval", sent >= 0, (await L.text(page)).slice(0, 220));
  await L.go(page, origin, `/studio/projects/${A}?tab=files`); await L.until(page, /live-test-artwork/);
  L.check(P, "Sent proof becomes visible to the client", /Visible to client/.test(await L.text(page, "#studio-files")), (await L.text(page, "#studio-files")).slice(0, 120));
  await L.go(page, origin, "/studio/queues/approvals"); const qa = await L.until(page, new RegExp(A)); L.check(P, "Client approvals queue lists the project", qa >= 0);
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
