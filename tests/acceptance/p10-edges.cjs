// Phase 10: expired session mid-action, signed-out deep link, invalid links, failed-notification queue, mobile studio bar, keyboard tabs.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "10 edge cases";
(async () => {
  const b = await chromium.launch(); const { a: A, b: B } = L.codes();
  // 10a expired session during a save (client B, board)
  const s = await L.signIn(b, "b", { viewport: { width: 1280, height: 860 } }); const { page, origin } = s;
  await L.go(page, origin, `/projects/${B}?tab=board`); await L.until(page, /Add to the board/i);
  const form = page.getByRole("form", { name: "Add to the board" });
  await form.getByLabel("Title").fill("QA B: navy and silver"); await form.getByLabel("Details").fill("Session-expiry test note.");
  await page.waitForTimeout(1200);
  await page.route("**/_serverFn/**", (route) => { const h = { ...route.request().headers() }; for (const k of Object.keys(h)) if (/authorization/i.test(k)) h[k] = "Bearer expired.invalid.token"; return route.continue({ headers: h }); });
  await form.getByRole("button", { name: "Add to board" }).click();
  const se = await L.until(page, /Sign in again|session has ended|sign in/i, 20000);
  const link = await page.getByRole("link", { name: "Sign in again" }).getAttribute("href").catch(() => "");
  L.check(P, "Expired session on save: clear message and sign-in link with return", se >= 0 && /returnTo=/.test(link || ""), (link || (await L.text(page, "form[aria-label='Add to the board']")).slice(-200)));
  L.check(P, "Expired session: note text kept in the form", (await form.getByLabel("Title").inputValue()) === "QA B: navy and silver");
  await page.unroute("**/_serverFn/**");
  // 10b signed out → deep link → login with returnTo
  await page.evaluate(() => { localStorage.removeItem("base44_access_token"); localStorage.removeItem("token"); });
  await page.goto(origin + `/projects/${B}?tab=approvals&base44_data_env=dev`, { waitUntil: "load" }); for (let i = 0; i < 45 && page.url().includes("/projects/"); i++) await page.waitForTimeout(1000);
  const lu = new URL(page.url()); L.check(P, "Signed-out deep link goes to sign-in with return destination", /login/.test(lu.pathname + lu.host) && decodeURIComponent(lu.search).includes(`/projects/${B}`), lu.host.split(".")[0].slice(0, 20) + lu.pathname + decodeURIComponent(lu.search).replace(/base44_data_env=dev&?/, "").slice(0, 120));
  // sign back in in the same browser: draft still restored
  await L.signIn(b, "b", {}, s); await L.go(page, origin, `/projects/${B}?tab=board`); await L.until(page, /Add to the board/i);
  L.check(P, "After signing in again, the unsaved note is restored", (await form.getByLabel("Title").inputValue()) === "QA B: navy and silver");
  await form.getByRole("button", { name: "Add to board" }).click(); const saved = await L.until(page, /Session-expiry test note/, 30000);
  await page.waitForTimeout(2000); L.check(P, "Note saves after re-authentication", saved >= 0 && (await form.getByLabel("Title").inputValue()) === "");
  // 10c invalid links (client)
  await L.go(page, origin, `/projects/ORA-1999-999`); L.check(P, "Unknown project code (client) shows not found", /cannot find that project/i.test(await L.text(page)));
  await L.go(page, origin, `/projects/${B}?tab=bogus`); L.check(P, "Unknown tab falls back to overview", (await L.until(page, /Request details|Submitted/i)) >= 0);
  // 10f keyboard tabs
  await page.getByRole("link", { name: "Overview" }).first().focus(); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(1500);
  const focused = await page.evaluate(() => document.activeElement?.innerText?.trim()); L.check(P, "Arrow keys move between project tabs", /Creative board/i.test(focused || ""), focused);
  await s.ctx.close();
  // admin edges
  const ad = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const ap = ad.page; const log = L.watch(ap);
  await L.go(ap, origin, `/studio/projects/ORA-1999-999`); L.check(P, "Unknown project code (studio) shows not found with a way back", /not found|cannot find|no project/i.test(await L.text(ap)) && (await ap.getByRole("link", { name: /Command centre|Back/i }).count()) > 0, (await L.text(ap)).slice(0, 140));
  await L.go(ap, origin, `/studio/queues/failed`); await L.until(ap, /Failed notifications/i); const fq = await L.text(ap);
  const n = Number((fq.match(/Failed notifications \((\d+)\)/i) || [0, 0])[1]);
  L.check(P, "Failed notifications queue shows delivery record and Resend", n === 0 ? /Every notification was delivered/i.test(fq) : /Resend/.test(fq) && /attempt|error|failed/i.test(fq), `${n} items: ` + fq.slice(0, 220));
  L.check(P, "No server errors (admin)", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await ad.ctx.close();
  // 10e studio on a phone: primary action reachable without scrolling
  const ph = await L.signIn(b, "admin", { ...devices["iPhone 13"] });
  await L.go(ph.page, origin, `/studio/projects/${B}`); await L.until(ph.page, /SCOPE REVIEW/i);
  await L.until(ph.page, /Back/, 30000); await ph.page.waitForTimeout(1500);
  const vis = await ph.page.evaluate(() => [...document.querySelectorAll("button,a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= innerHeight - 140 && r.bottom <= innerHeight; }).map((e) => e.innerText.trim()).filter(Boolean));
  L.check(P, "Phone: Back and the primary action stay in a bar at the bottom of the screen", vis.some((t) => /^Back/.test(t)) && vis.some((t) => !/^Back/.test(t)), JSON.stringify(vis));
  await ph.page.screenshot({ path: L.shot("p10-studio-phone.png") });
  await L.go(ph.page, origin, `/studio`); await ph.page.screenshot({ path: L.shot("p10-command-centre-phone.png"), fullPage: true });
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
