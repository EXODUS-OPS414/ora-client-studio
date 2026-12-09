// Phase 13: client B uploads artwork → Artwork to review queue → exact file → needs replacement (note required) →
// client sees the note; Follow-up due KPI → queue → project.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "13 artwork & follow-up";
(async () => {
  const b = await chromium.launch(); const B = L.codes().b;
  const c = await L.signIn(b, "b", { ...devices["iPhone 13"] }); const lc = L.watch(c.page); const origin = c.origin;
  await L.go(c.page, origin, `/projects/${B}?tab=files`); await L.until(c.page, /Add files/);
  await c.page.locator("main input[type=file]").first().setInputFiles(L.FIX + "live-test-brief.pdf");
  L.check(P, "Client uploads a file from the phone", (await L.until(c.page, /live-test-brief\.pdf/, 60000)) >= 0);
  const ad = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const log = L.watch(ad.page); const p = ad.page;
  await L.go(p, origin, "/studio"); await p.locator('a[href*="/studio/queues/artwork"]').first().click(); await p.waitForURL(/queues\/artwork/);
  L.check(P, "Artwork to review queue lists the upload", (await L.until(p, new RegExp("Artwork to review[^]*" + B))) >= 0);
  await p.locator("main").getByRole("link", { name: new RegExp(B) }).first().click(); await p.waitForURL(/projects\//); await L.until(p, /live-test-brief/);
  const u = new URL(p.url()); L.check(P, "Queue item opens the Files tab at the file", u.searchParams.get("tab") === "files" && /^#file-/.test(u.hash), u.search.replace(/base44_data_env=dev&?/, "") + u.hash);
  const row = p.locator(u.hash);
  await row.getByRole("button", { name: "Needs replacement" }).click();
  L.check(P, "Replacement request needs a note", await row.getByRole("button", { name: "Ask the client" }).isDisabled());
  await row.locator("input").fill("QA: please send a vector (AI/EPS) version.");
  await row.getByRole("button", { name: "Ask the client" }).click();
  L.check(P, "File marked as needing replacement", (await L.until(p, /needs replacement|replacement requested/i, 30000, u.hash)) >= 0, (await L.text(p, u.hash)).slice(0, 160));
  await L.go(p, origin, "/studio/queues/artwork"); await L.until(p, /Artwork to review/);
  L.check(P, "Reviewed file left the Artwork queue", !(await L.text(p)).includes(B + " ·"));
  await L.go(c.page, origin, `/projects/${B}?tab=files`); L.check(P, "Client sees the studio's replacement note", (await L.until(c.page, /vector \(AI\/EPS\)/, 30000)) >= 0);
  await L.go(p, origin, "/studio"); const fu = p.locator('a[href*="/studio/queues/follow_up"]').first(); const n = Number(((await fu.innerText()).match(/\d+/) || [0])[0]);
  await fu.click(); await p.waitForURL(/follow_up/); await L.until(p, /Follow-up due/);
  const rows = await p.locator("main").getByRole("link", { name: /ORA-\d{4}-\d+/ }).count();
  L.check(P, "Follow-up due KPI matches its queue", rows === n, `KPI ${n}, rows ${rows}`);
  if (rows) { await p.locator("main").getByRole("link", { name: /ORA-\d{4}-\d+/ }).first().click(); await p.waitForURL(/projects\//); await L.until(p, /Next:|NEXT ACTION/i);
    L.check(P, "Follow-up item opens the project with Back to Follow-up due", /Follow-up due/.test(await L.text(p, "nav[aria-label=Breadcrumb]"))); }
  L.check(P, "No server errors", [log, lc].every((l) => l.fails.length === 0 && l.errors.length === 0), JSON.stringify([log, lc]));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
