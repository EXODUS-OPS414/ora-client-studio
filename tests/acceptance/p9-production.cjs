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
  // Production → inspection, by the stage buttons.
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await L.go(page, origin, `/studio/projects/${A}?tab=production`); await L.until(page, /Move to |Record quality inspection/, 45000);
    if (/QUALITY INSPECTION/i.test(await L.text(page, "header"))) break;
    const names = (await page.getByRole("button").allInnerTexts()).map((t) => t.trim()).filter((t) => /^Move to (Production|Quality)/.test(t));
    if (!names.length) break;
    const r = await L.act(page, names[0], {}); seen.push(names[0].replace("Move to ", "") + (r.ok ? "" : " (FAILED)")); if (!r.ok) break;
    await page.waitForTimeout(2000);
  }
  L.check(P, "Advanced to quality inspection", /QUALITY INSPECTION/i.test(await L.text(page)), seen.join(" → "));
  // Inspection: every line must be ticked to pass.
  const qcFields = Object.fromEntries(["Piece count", "Garment style", "Decoration placement", "Stitching or print", "No stains", "Folded, bagged"].map((k) => [k, true]));
  const qc = await L.act(page, "Record quality inspection", qcFields); L.check(P, "Inspection recorded as passed", qc.ok, qc.error);
  const sched = await L.act(page, "Dates and delivery", { "Delivery method": "pickup" }).catch((e) => ({ ok: false, error: e.message }));
  if (!sched.ok) { const box = page.locator("div.border.p-4", { has: page.getByText("Dates and delivery", { exact: true }) }).first(); await box.getByLabel("Delivery method").selectOption("pickup").catch(() => {}); await box.locator("button[type=submit]").click().catch(() => {}); await page.waitForTimeout(3000); }
  // Release is blocked while the $175 balance is outstanding.
  await L.go(page, origin, `/studio/projects/${A}`); await L.until(page, /Balance due before release|Release for delivery/, 30000);
  L.check(P, "Primary action asks for the balance before release", /Balance due before release/.test(await L.text(page)), (await L.text(page)).match(/Balance due[^.]{0,80}/)?.[0] ?? "");
  await L.go(page, origin, `/studio/projects/${A}?tab=payments`);
  const bal = await L.act(page, "Record payment received", { "Amount received (USD)": "175", "Reference": `QA-BAL-${A}` }); L.check(P, "Balance recorded", bal.ok, bal.error);
  L.check(P, "Paid in full", (await L.until(page, /Paid in full/i, 20000)) >= 0);
  await L.go(page, origin, `/studio/projects/${A}?tab=production`); await L.until(page, /Move to Delivery|Release/, 30000);
  const rel = await L.act(page, "Move to Delivery", {}); L.check(P, "Released for delivery once paid", rel.ok, rel.error);
  const when = new Date(Date.now() + 2 * 864e5); when.setHours(10, 0, 0, 0); const local = new Date(when.getTime() - when.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const pick = await L.act(page, "Schedule pickup", { "From": local, "Where": "ORA studio — QA test, ignore" }); L.check(P, "Pickup scheduled", pick.ok, pick.error);
  L.check(P, "No server errors (studio)", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  // The client sees the pickup details and confirms receipt, which completes the project.
  const c = await L.signIn(b, "a", { viewport: { width: 1280, height: 860 } });
  await L.go(c.page, origin, `/projects/${A}#delivery`); await L.until(c.page, /Ready for pickup|pickup/i, 30000);
  L.check(P, "Client sees pickup time and place", /ORA studio — QA test/.test(await L.text(c.page)), (await L.text(c.page, "#delivery")).slice(0, 200));
  L.check(P, "Client payment card shows paid in full", /Paid in full/i.test(await L.text(c.page, "#payment")), (await L.text(c.page, "#payment")).slice(0, 160));
  await c.page.locator("#receipt-note").fill("QA: collected, all 11 pieces checked");
  await c.page.getByRole("button", { name: "Yes, I collected it", exact: true }).click();
  L.check(P, "Client confirms receipt", (await L.until(c.page, /Your project is complete|This project is complete|Delivered/i, 60000)) >= 0);
  await L.go(c.page, origin, `/projects/${A}`); const ct = await L.text(c.page); L.check(P, "Client tracker shows completion", /complete|delivered/i.test(ct), ct.slice(0, 260));
  await c.page.screenshot({ path: L.shot("p9-client-complete.png"), fullPage: true });
  await L.go(page, origin, `/studio/projects/${A}`); await L.until(page, /This project is closed/, 30000); const t = await L.text(page); L.check(P, "Closed project shows completed and no further actions", /COMPLET/i.test(t) && /This project is closed/i.test(t) && !/Put on hold/.test(t));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
