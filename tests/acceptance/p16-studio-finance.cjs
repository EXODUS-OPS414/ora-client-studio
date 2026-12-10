// Phase 16: every new Command Centre number opens its queue and lands on the exact panel; the finance
// report and the archive filter work; studio pages on a phone keep the same actions.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "16 studio finance";
(async () => {
  const b = await chromium.launch(); const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  await L.go(page, origin, "/studio"); await L.until(page, /What needs attention today/);
  for (const [queue, label] of [["payments_due", "Payments due"], ["late", "Late or at risk"], ["issues", "Open issues"]]) {
    const tile = page.locator(`a[href*="/studio/queues/${queue}"]`).first();
    L.check(P, `Command Centre shows ${label}`, (await tile.count()) > 0);
    if (!(await tile.count())) continue;
    await tile.click(); await page.waitForURL(new RegExp(`/studio/queues/${queue}`)); await L.hydrated(page);
    L.check(P, `${label} opens its queue`, new RegExp(label, "i").test(await L.text(page)));
    await L.go(page, origin, "/studio"); await L.until(page, /What needs attention today/);
  }
  await L.go(page, origin, "/studio/finance"); await L.until(page, /Finance|Revenue|Collected/i);
  const fin = await L.text(page); L.check(P, "Finance report renders totals by category", /Revenue|Collected/i.test(fin) && /margin/i.test(fin), fin.slice(0, 200));
  await L.go(page, origin, "/studio/inquiries"); await L.until(page, /Every project, one register/);
  await page.getByRole("button", { name: "Show archived" }).click(); await page.waitForTimeout(1500);
  L.check(P, "Register archive filter toggles", /archived/i.test(await L.text(page)) && /archived=true/.test(page.url()));
  await L.go(page, origin, "/studio/automations"); await L.until(page, /Delivery log/);
  L.check(P, "Automations explains exact-message retry", /resends the exact message/i.test(await L.text(page)));
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  const m = await L.signIn(b, "admin", { ...devices["iPhone 13"] }); const A = L.codes().a;
  await L.go(m.page, origin, `/studio/projects/${A}?tab=payments`); await L.until(m.page, /Balance/);
  { const pay = await L.text(m.page); L.check(P, "Phone: project Payments tab shows balance and ledger", /Balance due/i.test(pay) && /Ledger \(\d+\)/i.test(pay), (pay.match(/Balance due[^]{0,20}/i) || [""])[0]); }
  await m.page.screenshot({ path: L.shot("p16-phone-payments.png"), fullPage: true });
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
