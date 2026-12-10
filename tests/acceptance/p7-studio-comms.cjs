// Phase 7: messages queue → handled; consultation queue → propose times; deliver revision round 1; double-tap audit.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "7 studio comms";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a; const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  await L.go(page, origin, `/studio/projects/${A}?tab=activity`); await L.until(page, /PROJECT HISTORY/i);
  const act = await L.text(page); const accepts = (act.match(/Client approved quote v1/g) || []).length;
  L.check(P, "Double tap on Accept recorded one acceptance", accepts === 1, `matches=${accepts}`);
  L.check(P, "Activity shows the client's actions with actor", /ORA Test Client A/.test(act) && /changes/i.test(act));
  await L.go(page, origin, "/studio/queues/messages"); await L.until(page, new RegExp(A));
  L.check(P, "Client messages queue shows the message", /sleeve print options/.test(await L.text(page)));
  await page.locator("main").getByRole("link", { name: new RegExp(A) }).first().click(); await page.waitForURL(/projects\//); await L.until(page, /sleeve print options/);
  const u = new URL(page.url()); L.check(P, "Message opens Communications tab at the message", u.searchParams.get("tab") === "communications" && /^#message-/.test(u.hash), u.search.replace(/base44_data_env=dev&?/, "") + u.hash);
  const mh = page.getByRole("button", { name: /Mark handled/i }).first(); await mh.click(); const h = await L.until(page, /Reopen/i, 30000); L.check(P, "Message marked handled", h >= 0);
  await L.go(page, origin, "/studio/queues/consultation"); const cq = await L.until(page, new RegExp(A)); L.check(P, "Consultation required queue lists the request", cq >= 0, (await L.text(page)).match(new RegExp(A + "[^]{0,120}"))?.[0]);
  await page.locator("main").getByRole("link", { name: new RegExp(A) }).first().click(); await page.waitForURL(/projects\//); await L.until(page, /Propose consultation times/);
  await page.getByRole("button", { name: "Propose consultation times" }).click();
  const slot = new Date(Date.now() + 2 * 864e5); slot.setUTCHours(16, 0, 0, 0); const loc = slot.toISOString().slice(0, 16);
  await page.locator("input[type=datetime-local]").first().fill(loc);
  await page.getByRole("button", { name: "Send times to the client" }).click();
  const pr = await L.until(page, /Proposed times/i, 40000); L.check(P, "Times proposed to the client", pr >= 0, (await L.text(page)).match(/Proposed times[^]{0,120}/)?.[0]);
  await L.go(page, origin, `/studio/projects/${A}?tab=approvals`); await L.until(page, /Deliver revision round 1|Send artwork for approval/);
  L.check(P, "Approvals tab offers revision round 1 delivery", /Deliver revision round 1/i.test(await L.text(page)));
  await page.locator("#action-request_artwork_approval input[type=checkbox]").first().check();
  await page.locator("#artwork-note").fill("QA: round 1 — larger logo, darker gold.");
  await page.getByRole("button", { name: "Send for approval", exact: true }).click();
  const r1 = await L.until(page, /CLIENT APPROVAL/i, 40000); L.check(P, "Revision round 1 delivered for approval", r1 >= 0);
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await page.screenshot({ path: L.shot("p7-approvals.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
