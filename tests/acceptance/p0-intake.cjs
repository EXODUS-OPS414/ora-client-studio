// Phase 0: each test client submits an inquiry while signed in (the sandbox preview admits signed-in visitors only).
const { chromium } = require("playwright"); const fs = require("fs"); const L = require("./lib.cjs"); const { signIn, go } = L;
async function lead(page, origin, who) {
  await go(page, origin, "/"); // Clear only the intake draft: localStorage also holds the sign-in token, and the intake must go in signed in.
  await page.evaluate(() => { localStorage.removeItem("ora-landing-intake-v2"); localStorage.removeItem("ora-landing-intake-v1"); }); await go(page, origin, "/"); await page.waitForTimeout(3000);
  await page.getByRole("button", { name: /Begin your project/i }).first().click(); await page.waitForTimeout(800);
  await page.getByText("Uniforms & team apparel").click();
  await page.getByText("An organization or business", { exact: true }).click(); await page.locator("#q-organization_name").fill(`ORA QA Org ${who.toUpperCase()}`);
  await page.getByText("Quarter-zips", { exact: true }).click();
  await page.locator("#q-quantity_exact").fill("11"); await page.getByText("Artwork ready").click();
  await page.getByRole("button", { name: /Continue to Your Preferences/i }).click(); await page.waitForTimeout(800);
  await page.getByText("Embroidery", { exact: true }).click();
  await page.getByText("I have a vision. Guide me.").click();
  await page.getByText("I'll pick it up", { exact: true }).click();
  await page.getByLabel(/Anything else we should know/).fill(`ORA QA journey — client ${who.toUpperCase()}. Branch preview, TEST data, safe to delete.`);
  await page.getByRole("button", { name: /Continue to Let's Connect/i }).click(); await page.waitForTimeout(800);
  await page.getByLabel("Your name").fill(`ORA Test Client ${who.toUpperCase()}`); await page.getByLabel("Email or phone").fill(`info+client-${who}@oracollectivestudios.com`);
  const review = await page.locator("section[aria-labelledby=review-heading]").innerText().catch(() => "");
  const reviewOk = /11 pieces/.test(review) && /Embroidery/.test(review) && /Pickup/.test(review) && /ORA QA Org/.test(review);
  const signedIn = await page.evaluate(() => !!localStorage.getItem("base44_access_token"));
  await page.waitForTimeout(6500);
  await page.getByRole("button", { name: /Send to the studio/i }).click();
  const done = page.getByText("Your vision is with the studio.");
  await Promise.race([done.waitFor({ timeout: 60000 }), page.getByRole("alert").first().waitFor({ timeout: 60000 })]).catch(() => {});
  await page.waitForTimeout(1500);
  const ok = await done.isVisible();
  const code = ok ? ((await page.locator("body").textContent()).match(/ORA-\d{4}-\d{3,}/) || [""])[0] : "";
  return { who, ok, code, reviewOk, signedIn, alert: ok ? "" : (await page.getByRole("alert").allTextContents()).join(" | ") };
}
(async () => {
  // The intake returns the earlier reference for the same request within 10 minutes, so a re-run
  // inside that window would reuse the previous run's projects. Fail loudly instead.
  const CODES = require("path").join(L.OUT, "codes.json"); const before = fs.existsSync(CODES) ? Object.values(JSON.parse(fs.readFileSync(CODES, "utf8"))) : [];
  const b = await chromium.launch(); const out = {};
  for (const who of ["a", "b"]) { const { ctx, page: p, origin } = await signIn(b, who); const r = await lead(p, origin, who); console.log(JSON.stringify(r));
    L.check("0 intake", `Client ${who.toUpperCase()}: review shows organization, 11 pieces, embroidery, pickup`, r.reviewOk);
    L.check("0 intake", `Client ${who.toUpperCase()}: still signed in at submit`, r.signedIn);
    L.check("0 intake", `Client ${who.toUpperCase()}: inquiry submitted`, r.ok && !!r.code, r.alert);
    L.check("0 intake", `Client ${who.toUpperCase()}: a new project, not the previous run's`, !!r.code && !before.includes(r.code), r.code + (before.includes(r.code) ? " (re-run within 10 minutes of the last one: wait and run again)" : "")); out[who] = r.code; await ctx.close(); }
  fs.writeFileSync(require("path").join(L.OUT, "codes.json"), JSON.stringify(out)); await b.close();
})().catch((e) => { console.error(String(e.message).split("\n")[0]); process.exit(1); });
