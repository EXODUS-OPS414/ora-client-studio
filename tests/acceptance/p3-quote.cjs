// Phase 3: quote draft preserved across reload → save draft → review and send → Quotes out; client can't see the draft / internal cost.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "3 quote";
(async () => {
  const b = await chromium.launch(); const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  const A = L.codes().a;
  await L.go(page, origin, `/studio/projects/${A}?tab=quotes`);
  L.check(P, "Quotes tab deep link", /Line items/i.test(await L.text(page)));
  await page.locator("#q-valid").fill(new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10)); // set first; it may be prefilled
  await page.getByLabel("Item 1 description").fill("Custom screen-printed tee, 2-colour front");
  await page.getByLabel("Item 1 quantity").fill("60"); await page.getByLabel("Item 1 unit price").fill("18.50");
  await page.locator("#q-internal_cost").fill("612");
  await page.locator("#q-message").fill("QA quote v1 — thank you for choosing ORA.").catch(() => {});
  await page.waitForTimeout(1500);
  // Unsaved work survives a reload.
  await page.reload({ waitUntil: "load" }); await L.hydrated(page); await L.until(page, /Line items/);
  const kept = await page.getByLabel("Item 1 description").inputValue();
  L.check(P, "Unsaved quote work restored after reload", kept.startsWith("Custom screen-printed tee") && /Restored your unsaved changes/.test(await L.text(page)), kept);
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  const saved = await L.until(page, /Draft quote v1/i); L.check(P, "Draft saved", saved >= 0, saved);
  await page.getByRole("button", { name: /Review and send/ }).click();
  const conf = await L.text(page); L.check(P, "Send asks for confirmation with total and recipient", /\$1,110\.00/.test(conf) && /info\+client-a@/.test(conf), (conf.match(/Send quote v1[^?]*\?/) || [""])[0]);
  await page.getByRole("button", { name: "Send to client", exact: true }).click();
  const sent = await L.until(page, new RegExp(A + " · [^]*?QUOTE ISSUED", "i"), 40000); L.check(P, "Quote sent and status updates", sent >= 0, sent);
  const body = await L.text(page); L.check(P, "Sent quote listed with total", /1,110\.00/.test(body));
  await L.go(page, origin, "/studio");
  await page.locator('a[href*="/studio/queues/quotes_out"]').first().click(); await page.waitForURL(/quotes_out/);
  const q = await L.until(page, new RegExp("Quotes out[^]*" + A)); L.check(P, "Quotes out queue lists the project", q >= 0);
  await page.locator("main").getByRole("link", { name: new RegExp(A) }).first().click(); await page.waitForURL(/projects\//);
  const u = new URL(page.url()); L.check(P, "Quotes out item opens the Quotes tab at the quote", u.searchParams.get("tab") === "quotes" && /^#quote-/.test(u.hash) && (u.searchParams.get("from") || "").includes("quotes_out"), u.search + u.hash);
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await page.screenshot({ path: L.shot("p3-quote.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
