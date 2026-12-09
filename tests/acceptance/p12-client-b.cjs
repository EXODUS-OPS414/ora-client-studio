// Phase 12: client B — quote v1 → changes requested → studio sends v2 (replaces) → B accepts; whiteboard visibility; A cannot see B's board.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "12 client B revision";
async function quote(page, origin, B, desc, qty, price) {
  await L.go(page, origin, `/studio/projects/${B}?tab=quotes`); await L.until(page, /Line items/);
  await page.locator("#q-valid").fill(new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10));
  await page.getByLabel("Item 1 description").fill(desc); await page.getByLabel("Item 1 quantity").fill(qty); await page.getByLabel("Item 1 unit price").fill(price);
  await page.getByRole("button", { name: /Review and send/ }).click(); await page.getByRole("button", { name: "Send to client", exact: true }).click();
  return L.until(page, /QUOTE ISSUED/i, 40000);
}
(async () => {
  const b = await chromium.launch(); const { a: A, b: B } = L.codes();
  const ad = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(ad.page); const origin = ad.origin;
  L.check(P, "Quote v1 sent to B", (await quote(ad.page, origin, B, "Embroidered polo, left chest", "40", "32")) >= 0);
  // Whiteboard: one internal note, one client-visible note.
  await L.go(ad.page, origin, `/studio/projects/${B}?tab=whiteboard`); await L.until(ad.page, /Add to the board/i);
  const f = ad.page.getByRole("form", { name: "Add to the board" });
  await f.getByLabel("Title").fill("QA internal: supplier lead time risk"); await f.getByRole("button", { name: "Add to board" }).click(); await L.until(ad.page, /QA internal: supplier/);
  await ad.page.waitForTimeout(1500); await f.getByLabel("Title").fill("QA shared: thread colour options"); await f.getByLabel("Show to the client").check(); await f.getByRole("button", { name: "Add to board" }).click();
  // Sharing asks for confirmation naming the exact recipient and project before anything is shown.
  const dlg = ad.page.getByRole("alertdialog"); await dlg.waitFor({ timeout: 30000 }).catch(() => {});
  const dt = (await dlg.innerText().catch(() => "")).replace(/\s+/g, " ");
  L.check(P, "Share confirmation names the client and project", /Share outside the studio/.test(dt) && new RegExp(B).test(dt) && /ORA Test Client B/.test(dt), dt.slice(0, 200));
  await dlg.getByRole("button", { name: "Show to this client", exact: true }).click(); await L.until(ad.page, /QA shared: thread colour/);
  const c = await L.signIn(b, "b", { ...devices["Pixel 7"] }); const lc = L.watch(c.page);
  await L.go(c.page, origin, `/projects/${B}?tab=board`); await L.until(c.page, /Add to the board/i); const bt = await L.text(c.page);
  L.check(P, "Client B sees the shared studio note but not the internal one", /QA shared: thread colour/.test(bt) && !/supplier lead time/.test(bt) && /navy and silver/.test(bt));
  L.check(P, "Client B never sees supplier cost or drafts", !/Internal cost|QA internal/.test(bt));
  await L.go(c.page, origin, `/projects/${B}?tab=approvals`); await L.until(c.page, /Accept…/);
  await c.page.getByRole("button", { name: "Request changes" }).first().click();
  await c.page.locator("textarea[id^=quote-note-]").fill("QA B: can we do 60 pieces instead of 40?"); await c.page.getByRole("button", { name: "Send change request" }).click();
  L.check(P, "Client B change request recorded", (await L.until(c.page, /changes requested|studio will|revised/i, 40000)) >= 0, (await L.text(c.page)).slice(0, 200));
  await L.go(ad.page, origin, `/studio/projects/${B}`); const st = await L.until(ad.page, /QA B: can we do 60 pieces/, 30000);
  L.check(P, "Studio sees the change request on the project", st >= 0, (await L.text(ad.page)).slice(0, 220));
  L.check(P, "Quote v2 sent (replaces v1)", (await quote(ad.page, origin, B, "Embroidered polo, left chest", "60", "30")) >= 0);
  await L.go(c.page, origin, `/projects/${B}?tab=approvals`); await L.until(c.page, /Accept…/); const ct = await L.text(c.page);
  L.check(P, "Client B sees v2 at the new total and v1 is no longer actionable", /1,800\.00/.test(ct) && (await c.page.getByRole("button", { name: "Accept…" }).count()) === 1);
  await c.page.getByRole("button", { name: "Accept…" }).click(); await c.page.getByRole("button", { name: "Accept quote", exact: true }).click();
  L.check(P, "Client B accepted v2", (await L.until(c.page, /accepted/i, 40000)) >= 0);
  await L.go(ad.page, origin, `/studio/projects/${B}`); L.check(P, "Studio record shows quote accepted", (await L.until(ad.page, /QUOTE ACCEPTED/i, 30000)) >= 0);
  // Cross-client: A cannot see B's board items anywhere.
  const ca = await L.signIn(b, "a", { viewport: { width: 1280, height: 860 } }); await L.go(ca.page, origin, `/projects/${A}?tab=board`); await L.until(ca.page, /QA mood/);
  L.check(P, "Client A's board has none of client B's notes", !/navy and silver|thread colour|supplier lead/.test(await L.text(ca.page)));
  L.check(P, "No server errors", [log, lc].every((l) => l.fails.length === 0 && l.errors.length === 0), JSON.stringify([log, lc]));
  await c.page.screenshot({ path: L.shot("p12-client-b-android.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
