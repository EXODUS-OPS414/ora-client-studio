// Phase 8: client A (desktop) books a consultation (real calendar) and approves revision round 1.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "8 client booking & approval";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a; const { page, origin } = await L.signIn(b, "a", { viewport: { width: 1280, height: 860 } }); const log = L.watch(page);
  await L.go(page, origin, `/projects`); await L.until(page, new RegExp(A));
  L.check(P, "Project list shows the client's next step", /consultation|artwork|approve/i.test(await L.text(page)), (await L.text(page)).match(/Next step[^]{0,80}/i)?.[0]);
  await L.go(page, origin, `/projects/${A}?tab=consultation`); await L.until(page, /Choose the time/);
  await page.locator("input[name=slot]").first().check();
  await page.getByRole("button", { name: "Book this time" }).click();
  const bk = await L.until(page, /Booked for/, 60000); L.check(P, "Consultation booked", bk >= 0, (await L.text(page)).match(/Booked for[^]{0,140}/)?.[0]);
  await page.waitForTimeout(8000); await page.reload({ waitUntil: "load" }); await L.hydrated(page); await L.until(page, /Booked for/);
  const meet = await page.getByRole("link", { name: "Join the video call" }).getAttribute("href").catch(() => "");
  L.check(P, "Real calendar event with Meet link", /^https:\/\/meet\.google\.com\//.test(meet || ""), meet ? "meet.google.com link present" : (await L.text(page)).match(/Booked for[^]{0,200}/)?.[0]);
  await L.go(page, origin, `/projects/${A}?tab=approvals`); await L.until(page, /Approve…/);
  await page.getByRole("button", { name: "Approve…" }).first().click(); await page.getByRole("button", { name: "Approve artwork", exact: true }).click();
  const ok = await L.until(page, /approved/i, 40000); L.check(P, "Artwork approved by the client", ok >= 0);
  await L.go(page, origin, `/projects/${A}`); await L.until(page, /Project stages|Inquiry received/);
  const t = await L.text(page); L.check(P, "Nothing waiting on the client after approval", !/Waiting on you/i.test(t), t.match(/Waiting on you[^]{0,100}/i)?.[0] || "");
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await page.screenshot({ path: L.shot("p8-client-desktop.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
