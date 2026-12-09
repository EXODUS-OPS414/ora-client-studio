// Phase 2: hold (reason + resolution required) → Blocked queue with reason → resume; page refresh timing.
const { chromium } = require("playwright"); const L = require("./lib.cjs"); const P = "2 hold & resume";
const until = async (page, re, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await L.text(page))) return Date.now() - t0; await page.waitForTimeout(250); } return -1; };
(async () => {
  const b = await chromium.launch(); const { page, origin } = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(page);
  const A = L.codes().a; const reqs = []; page.on("request", (r) => { if (r.url().includes("_serverFn")) reqs.push([Date.now(), r.url().split("_serverFn/")[1]?.slice(0, 40)]); });
  await L.go(page, origin, `/studio/projects/${A}`);
  const t0 = Date.now(); const h = await L.act(page, "Put on hold", { Reason: "QA: waiting on brand guidelines", "What resolves it": "Client sends brand guide PDF" });
  L.check(P, "Hold recorded", h.ok, h.error);
  const ms = await until(page, /On hold/i); L.check(P, "Project page shows hold without manual refresh", ms >= 0, ms >= 0 ? `after ${ms} ms` : "not within 30 s");
  console.log("requests after submit", reqs.filter(([t]) => t >= t0).map(([t, n]) => `${t - t0}ms ${n}`));
  await L.go(page, origin, "/studio/queues/blocked");
  const q = await L.text(page); L.check(P, "Blocked queue lists project with reason and resolution", q.includes(A) && /brand guidelines/.test(q) && /brand guide PDF/.test(q), q.slice(0, 300));
  await page.getByRole("link", { name: new RegExp(A) }).first().click(); await page.waitForURL(/projects\//); await L.hydrated(page);
  L.check(P, "Blocked item opens project with return to Blocked", /Blocked projects/.test(await L.text(page, "nav[aria-label=Breadcrumb]")));
  const titles = await page.getByRole("button").allInnerTexts(); const resumeTitle = titles.find((t) => /^Resume/.test(t.trim()));
  const r = await L.act(page, (resumeTitle || "Resume project").trim(), { "How the hold was resolved": "QA: guide received", "Next action": "Build and send quote v1" });
  L.check(P, "Resume requires and records a note", r.ok, r.error);
  const ms2 = await until(page, /Scope review/i); L.check(P, "Resumed to previous stage (scope review)", ms2 >= 0, ms2 >= 0 ? `after ${ms2} ms` : "");
  L.check(P, "No server errors", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
