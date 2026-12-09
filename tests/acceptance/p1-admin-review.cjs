// Phase 1: Command Centre → New inquiries → project → review → back to queue; counts update.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "1 admin review (" + (process.argv[2] || "a") + ")";
(async () => {
  const b = await chromium.launch(); const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  const WHO = process.argv[2] || "a"; const A = L.codes()[WHO];
  await L.go(page, origin, "/studio");
  const kpi = page.getByRole("link", { name: /New inquiries/i }).first(); const before = Number(((await kpi.innerText()).match(/\d+/) || [0])[0]);
  L.check(P, "KPI New inquiries shows a count", before > 0, before);
  await kpi.click(); await page.waitForURL(/\/studio\/queues\/new/, { timeout: 30000 }); await L.hydrated(page);
  L.check(P, "KPI opens the New inquiries queue", page.url().includes("/studio/queues/new"), page.url().replace(origin, "").replace(/base44_data_env=dev&?/, ""));
  await page.getByLabel(/Search/i).first().fill(A); await page.getByLabel(/Search/i).first().press("Enter"); await page.waitForTimeout(1500);
  L.check(P, "Queue search persists in URL", page.url().includes("q=" + A), page.url().replace(origin, ""));
  const row = page.getByRole("link", { name: new RegExp(A) }).first(); await row.waitFor({ timeout: 20000 });
  const queueUrl = page.url(); await row.click(); await page.waitForURL(/\/studio\/projects\//, { timeout: 30000 }); await L.hydrated(page);
  const u = new URL(page.url()); L.check(P, "Queue item opens the project with return context", u.pathname.endsWith(A) && (u.searchParams.get("from") || "").includes("/studio/queues/new"), u.pathname + " from=" + u.searchParams.get("from"));
  L.check(P, "Breadcrumb names the queue", /New inquiries/.test(await L.text(page, "nav[aria-label=Breadcrumb]")), await L.text(page, "nav[aria-label=Breadcrumb]"));
  // Hold requires reason + resolution: submitting empty is refused inline.
  const empty = await L.act(page, "Record review outcome", {}, {});
  L.check(P, "Review cannot complete without outcome and next action", !empty.ok && /Required/.test(empty.error), empty.error.slice(0, 120));
  await page.getByRole("button", { name: "Close", exact: true }).first().click().catch(() => {});
  const r = await L.act(page, "Record review outcome", { "Review outcome": "QA: in scope, 50–99 tees, artwork supplied.", "Next action": "Build and send quote v1" });
  L.check(P, "Review recorded", r.ok, r.error);
  const ms = await L.until(page, /Next: Build and send quote v1/);
  const head = await L.text(page);
  L.check(P, "Project page refreshes after the action (no manual reload)", ms >= 0, ms >= 0 ? `after ${ms} ms` : head.slice(0, 200));
  L.check(P, "Status shows Scope review after review", new RegExp(A + " · [^]*?SCOPE REVIEW", "i").test(head), head.slice(0, 160));
  // Back link returns to the queue with the filter kept.
  await page.getByRole("link", { name: /Back to New inquiries|New inquiries/ }).first().click(); await page.waitForURL(/\/studio\/queues\/new/, { timeout: 30000 }); await L.hydrated(page);
  L.check(P, "Back returns to the same queue with its search", page.url().includes("q=" + A), page.url().replace(origin, ""));
  L.check(P, "Reviewed project left the New inquiries queue", !(await L.text(page)).includes(A + " ·"), "");
  await L.go(page, origin, "/studio");
  const after = Number(((await page.getByRole("link", { name: /New inquiries/i }).first().innerText()).match(/\d+/) || [0])[0]);
  L.check(P, "Command Centre count is not stale", after === before - 1, `${before} → ${after}`);
  const scope = page.locator('a[href*="/studio/queues/scope"]').first(); await scope.click(); await page.waitForURL(/queues\/scope/); await L.hydrated(page);
  const sq = await L.until(page, new RegExp(A)); L.check(P, "Project appears in Scope review queue", sq >= 0, sq >= 0 ? `after ${sq} ms` : (await L.text(page)).slice(0, 200));
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await page.screenshot({ path: L.shot("p1-scope-queue.png") }); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
