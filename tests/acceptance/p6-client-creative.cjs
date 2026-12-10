// Phase 6: client A (phone): artwork changes (round 1 of 2), board note with draft kept + failed save + retry, message, consultation request; return later.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "6 client creative";
(async () => {
  const b = await chromium.launch(); const A = L.codes().a;
  const s = await L.signIn(b, "a", { ...devices["iPhone 13"] }); const { page, origin } = s; const log = L.watch(page);
  await L.go(page, origin, `/projects/${A}`); await L.until(page, /Waiting on you/i);
  L.check(P, "Client sees artwork waiting", /artwork/i.test(await L.text(page)), (await L.text(page)).match(/Waiting on you[^]{0,140}/i)?.[0]);
  await page.locator("a", { hasText: /artwork/i }).first().click(); await L.until(page, /Approve…/);
  const ap = await L.text(page); L.check(P, "Proof file is visible on the approval", /live-test-artwork/.test(ap));
  await page.getByRole("button", { name: "Request changes", exact: true }).first().click();
  const sendBtn = page.getByRole("button", { name: "Send changes", exact: true });
  L.check(P, "Changes need a note (button disabled until written)", await sendBtn.isDisabled());
  await page.locator("textarea[id^=art-note-]").first().fill("QA: please make the logo 10% larger and use the darker gold.");
  await sendBtn.click();
  const ch = await L.until(page, /changes requested|studio is revising|revision/i, 40000); L.check(P, "Change request recorded and page updates", ch >= 0, ch);
  L.check(P, "Revision count shown to client", /Revisions included\s*2 \(1 left\)/i.test(await (async () => { await L.go(page, origin, `/projects/${A}?tab=overview`); await L.until(page, /Revisions included/); return L.text(page); })()), ((await L.text(page)).match(/Revisions included[^]{0,20}/) || [""])[0]);
  // Board: draft survives reload; a failed save shows an error and retry posts exactly once.
  await L.go(page, origin, `/projects/${A}?tab=board`); await L.until(page, /Add to the board/i);
  const form = page.getByRole("form", { name: "Add to the board" });
  await form.getByLabel("Title").fill("QA mood: deep green and gold"); await form.getByLabel("Details").fill("Something like a vintage varsity crest.");
  await page.waitForTimeout(1200); await page.reload({ waitUntil: "load" }); await L.hydrated(page); await L.until(page, /Add to the board/i);
  L.check(P, "Unsaved board note restored after reload", (await form.getByLabel("Title").inputValue()) === "QA mood: deep green and gold" && /Restored your unsaved note/.test(await L.text(page)));
  await form.locator("input[type=file]").setInputFiles(L.FIX + "live-test-artwork.jpg"); await L.until(page, /Image: live-test-artwork/, 60000);
  let aborted = 0; await page.route("**/_serverFn/**", async (route) => { if (route.request().method() === "POST" && aborted === 0) { aborted++; return route.abort("failed"); } return route.continue(); });
  await form.getByRole("button", { name: "Add to board" }).click();
  const err = await L.until(page, /Try again|could not|connection|network/i, 20000); L.check(P, "Failed save shows an error with retry; work kept", err >= 0 && (await form.getByLabel("Title").inputValue()) !== "", (await L.text(page, "form[aria-label='Add to the board']")).slice(-160));
  await page.unroute("**/_serverFn/**");
  const retry = form.getByRole("button", { name: /Try again/i }); if (await retry.isVisible().catch(() => false)) await retry.click(); else await form.getByRole("button", { name: "Add to board" }).click();
  const added = await L.until(page, /QA mood: deep green and gold[^]*QA mood|Something like a vintage varsity crest/, 30000);
  await page.waitForTimeout(2500);
  const count = await page.locator("main li", { hasText: "QA mood: deep green and gold" }).filter({ has: page.getByRole("button", { name: /^Edit$/ }) }).count();
  L.check(P, "Retry posts the note exactly once", added >= 0 && count === 1, `occurrences=${count}`);
  // Message to the studio.
  await L.go(page, origin, `/projects/${A}?tab=messages`); await L.until(page, /Messages|No messages/i);
  await page.locator("main textarea").first().waitFor({ timeout: 60000 }); await page.locator("main textarea").first().fill("QA: Could we also add sleeve print options?");
  await page.locator("main").getByRole("button", { name: /^Send/ }).first().click();
  const m = await L.until(page, /sleeve print options/, 30000); L.check(P, "Client message sent and shown in thread", m >= 0);
  // Consultation request.
  await L.go(page, origin, `/projects/${A}?tab=consultation`); await L.until(page, /consultation/i);
  await page.locator("main textarea").first().waitFor({ timeout: 60000 }); await page.locator("main textarea").first().fill("QA: talk through sleeve prints and colours.");
  await page.locator("main").getByRole("button", { name: /Request/i }).first().click();
  const cq = await L.until(page, /requested|we'll propose|studio will (propose|suggest)|waiting for times/i, 30000); L.check(P, "Consultation requested", cq >= 0, (await L.text(page)).slice(0, 200));
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await s.ctx.close();
  // Return later: new sign-in, the board note and change request are still there.
  const s2 = await L.signIn(b, "a", { ...devices["iPhone 13"] });
  await L.go(s2.page, origin, `/projects/${A}?tab=board`); const back = await L.until(s2.page, /QA mood: deep green and gold/);
  L.check(P, "Returning later: board work is still there", back >= 0);
  await s2.page.screenshot({ path: L.shot("p6-board-phone.png"), fullPage: true }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
