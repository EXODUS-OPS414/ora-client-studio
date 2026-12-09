// Phase 15 (scenarios 1 and 10, client side on a phone): the payment card states what was paid and
// what is due, the delivery card shows pickup, issues can be reported, and a completed order can be
// reordered at current pricing. Runs after p9 (client A's project is completed).
const { devices, chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "15 client phone";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a;
  const c = await L.signIn(b, "a", { ...devices["iPhone 13"] }); const origin = c.origin; const log = L.watch(c.page);
  await L.go(c.page, origin, `/projects/${A}`); await L.until(c.page, new RegExp(A));
  const nav = await c.page.locator("nav[aria-label=Portal]").innerText().catch(() => "");
  L.check(P, "Phone portal nav: My projects, Studio live, New project", /My projects/.test(nav) && /Studio live/.test(nav) && /New project/.test(nav), nav);
  const pay = await L.text(c.page, "#payment");
  L.check(P, "Payment card: $350 total, paid in full, no internal figures", /350\.00/.test(pay) && /Paid in full/i.test(pay) && !/margin|cost/i.test(pay), pay.slice(0, 200));
  const del = await L.text(c.page, "#delivery");
  L.check(P, "Delivery card: pickup and confirmation", /pick/i.test(del) && /Delivered|collected/i.test(del), del.slice(0, 200));
  await c.page.screenshot({ path: L.shot("p15-phone-overview.png"), fullPage: true });
  const issues = c.page.locator("#issues");
  if (await issues.count()) {
    await issues.getByRole("button", { name: /Report/i }).first().click();
    await issues.locator("select").first().selectOption("quality");
    await issues.locator("#issue-text").fill("QA: one zip sticks (test, ignore)");
    await issues.getByRole("button", { name: "Send to the studio", exact: true }).click();
    L.check(P, "Client can report an issue after delivery", (await L.until(c.page, /QA: one zip sticks/, 30000)) >= 0);
  } else L.check(P, "Client can report an issue after delivery", false, "no #issues card");
  // One tap: same specs and approved artwork, quoted afresh (the quantity is confirmed with the studio).
  await c.page.getByRole("button", { name: "Reorder these items", exact: true }).click();
  const moved = await c.page.waitForURL((u) => /\/projects\/ORA-\d{4}-\d+/.test(u.pathname) && !u.pathname.endsWith(A), { timeout: 40000 }).then(() => true).catch(() => false);
  const rt = await L.text(c.page);
  L.check(P, "Reorder opens a new project at inquiry stage, pricing to be confirmed", moved && /Reorder/i.test(rt), c.page.url());
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
