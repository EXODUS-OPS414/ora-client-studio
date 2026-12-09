// Phase 9: production gate → authorize (confirm required) → advance each stage → client sees each stage; In production queue.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "9 production";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a; const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  await L.go(page, origin, `/studio/projects/${A}?tab=approvals`); await L.until(page, /Production gate|PRODUCTION AUTHORIZED|PRODUCTION\b/i);
  const already = !/Authorize production/.test(await L.text(page));
  if (!already) {
    const gate = await L.text(page, "#production-gate"); L.check(P, "Production gate shows all checks met", (gate.match(/✓/g) || []).length >= 3 && !/○/.test(gate), gate.slice(0, 200));
    const btn = page.getByRole("button", { name: "Authorize production", exact: true }).first(); await btn.click();
    const box = page.locator("div.border.p-4", { has: page.getByText("Authorize production", { exact: true }) }).first();
    L.check(P, "Authorization needs explicit confirmation", await box.locator("button[type=submit]").isDisabled());
    await box.locator("input[type=checkbox]").last().check(); await box.locator("button[type=submit]").click();
    const au = await L.until(page, /PRODUCTION AUTHORIZED/i, 40000); L.check(P, "Production authorized", au >= 0);
  }
  await L.go(page, origin, "/studio/queues/in_production"); L.check(P, "In production queue lists the project", (await L.until(page, new RegExp(A))) >= 0);
  const seen = [];
  for (let i = 0; i < 8; i++) {
    await L.go(page, origin, `/studio/projects/${A}?tab=production`); await L.until(page, /Move to |This project is closed/, 45000);
    const names = (await page.getByRole("button").allInnerTexts()).map((t) => t.trim()).filter((t) => /^Move to /.test(t));
    if (!names.length) break;
    const r = await L.act(page, names[0], {}); seen.push(names[0].replace("Move to ", "") + (r.ok ? "" : " (FAILED)"));
    if (!r.ok) { L.check(P, "Advance " + names[0], false, r.error); break; }
    await page.waitForTimeout(2500);
  }
  L.check(P, "Advanced through every production stage to completed", /Completion$/i.test(seen[seen.length - 1] || ""), seen.join(" → "));
  await L.go(page, origin, `/studio/projects/${A}`); await L.until(page, /This project is closed/, 30000); const t = await L.text(page); L.check(P, "Closed project shows completed and no further actions", /COMPLETION/i.test(t) && /This project is closed/i.test(t) && !/Put on hold/.test(t));
  L.check(P, "No server errors (studio)", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  const c = await L.signIn(b, "a", { viewport: { width: 1280, height: 860 } });
  await L.go(c.page, origin, `/projects/${A}`); await L.until(c.page, /Project stages|Inquiry received/);
  await L.until(c.page, /complete|delivered/i, 30000); const ct = await L.text(c.page); L.check(P, "Client tracker shows completion", /complete|delivered/i.test(ct), ct.slice(0, 260));
  await c.page.screenshot({ path: L.shot("p9-client-complete.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
