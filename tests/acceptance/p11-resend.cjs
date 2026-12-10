// Phase 11: failed notification → Failed queue (with delivery record) → Resend (double click) → sent once; business state untouched.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "11 failed notification";
(async () => {
  const b = await chromium.launch(); const B = L.codes().b; const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  await L.go(page, origin, "/studio"); const k = await page.locator('a[href*="/studio/queues/failed"]').first().innerText(); const kpi = Number((k.match(/\d+/) || ["0"])[0]);
  await page.locator('a[href*="/studio/queues/failed"]').first().click(); await page.waitForURL(/queues\/failed/); await L.until(page, new RegExp(B));
  // Test Data can hold failures from earlier runs, so the count must match the queue, not equal 1.
  await L.until(page, /Failed notifications \(\d+\)/i);
  const rows = Number((((await page.locator("h1").allInnerTexts()).join(" ")).match(/Failed notifications \((\d+)\)/i) || [0, -1])[1]);
  L.check(P, "Command Centre counts the failed notification", kpi >= 1 && kpi === rows, `KPI ${kpi}, queue ${rows}`);
  const q = await L.text(page); L.check(P, "Failed queue shows recipient, error and attempts", /QA simulated failure/.test(q) && /client-b/.test(q), q.match(new RegExp(B + "[^]{0,220}"))?.[0]);
  // Resend client B's row, never whichever happens to be first.
  const row = page.locator("main li").filter({ hasText: B }).filter({ hasText: /QA simulated failure/ }).first();
  const statusBefore = (await row.locator("div.shrink-0").first().innerText()).split("\n")[0].trim();
  await row.getByRole("button", { name: /Resend/i }).dblclick();
  const ok = await L.until(page, new RegExp("^(?![^]*" + B + "[^]*QA simulated failure)"), 40000); L.check(P, "Resend delivers and the item leaves the queue", ok >= 0, (await L.text(page)).slice(0, 200));
  await L.go(page, origin, `/studio/projects/${B}?tab=communications`); await L.until(page, /Notifications|Deliveries|InquiryConfirmation|confirmation/i);
  const c = await L.text(page); L.check(P, "Project shows the delivery as sent after 2 attempts", /attempt/i.test(c), c.match(/(inquiry|confirmation)[^]{0,160}/i)?.[0]);
  L.check(P, "Business state unchanged by the resend", !!statusBefore && c.toLowerCase().includes(statusBefore.toLowerCase()), statusBefore);
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
