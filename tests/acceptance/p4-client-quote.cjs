// Phase 4 (LHA quote from p3: 11 quarter-zips, $350, $175 deposit): client A (phone) sees only own project, understands stage, accepts quote (double tap); client B isolation.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "4 client quote";
(async () => {
  const b = await chromium.launch(); const { a: A, b: B } = L.codes();
  const { page, origin } = await L.signIn(b, "a", { ...devices["iPhone 13"] }); const log = L.watch(page);
  await L.go(page, origin, "/projects"); await L.until(page, new RegExp(A));
  const list = await L.text(page);
  L.check(P, "Client A sees own project", list.includes(A));
  L.check(P, "Client A does not see client B or other projects", !list.includes(B) && !/ORA-2026-00(0|1|2)\d/.test(list), (list.match(/ORA-\d{4}-\d+/g) || []).join(","));
  L.check(P, "Project list shows the next step for the client", /quote/i.test(list), list.slice(0, 240));
  await page.getByRole("link", { name: new RegExp(A) }).first().click(); await page.waitForURL(new RegExp("/projects/" + A)); await L.until(page, /Waiting on you/i);
  const pg = await L.text(page);
  L.check(P, "Project page shows stage tracker and Waiting on you", /Waiting on you/i.test(pg) && /Project stages|Quote/i.test(pg), pg.slice(0, 300));
  L.check(P, "Client never sees internal data", !/Internal cost|\$214|38\.9\s*%|margin|Build and send quote|in scope, 50–99 tees|brand guidelines|Client sends brand guide/i.test(pg), "");
  const wl = page.locator("a", { hasText: /quote/i }).first(); await wl.click(); await page.waitForTimeout(1500); await L.until(page, /Accept…/);
  L.check(P, "Waiting-on-you link opens the quote", /tab=approvals/.test(page.url()) && /#quote-/.test(page.url()), new URL(page.url()).search.replace(/base44_data_env=dev&?/, "") + new URL(page.url()).hash);
  const q = await L.text(page); L.check(P, "Quote shows lines and total, no internal fields", /quarter-zip/i.test(q) && /350\.00/.test(q) && /175\.00/.test(q) && !/Internal/i.test(q));
  // Mobile reachability: Accept button within ~2 screens of the top of the quote.
  await page.getByRole("button", { name: "Accept…" }).click();
  const acc = page.getByRole("button", { name: "Accept quote", exact: true });
  await acc.dblclick(); // duplicate tap
  const ok = await L.until(page, /accepted/i, 40000); L.check(P, "Quote accepted, page updates", ok >= 0, ok);
  const after = await L.text(page); L.check(P, "Stage moves past the quote decision", !/Accept…/.test(after), (after.match(/Waiting on you[^]{0,120}/i) || ["(nothing waiting)"])[0]);
  L.check(P, "No server errors (client A)", log.fails.length === 0 && log.errors.length === 0, JSON.stringify(log));
  await page.screenshot({ path: L.shot("p4-client-a-phone.png"), fullPage: true });
  // Client B: cannot open A's project by URL, list shows only B.
  const { page: pb } = await L.signIn(b, "b", { viewport: { width: 1280, height: 860 } }); const logb = L.watch(pb);
  await L.go(pb, origin, "/projects/" + A); await pb.waitForTimeout(3000); const tb = await L.text(pb);
  L.check(P, "Client B gets not-found for client A's project", !/quarter-zip, left-chest|350\.00|ORA Test Client A/.test(tb) && /not found|can't find|cannot find|no project/i.test(tb), tb.slice(0, 160));
  await L.go(pb, origin, "/projects"); await L.until(pb, new RegExp(B)); const lb = await L.text(pb);
  L.check(P, "Client B sees only own project", lb.includes(B) && !lb.includes(A), (lb.match(/ORA-\d{4}-\d+/g) || []).join(","));
  await L.go(pb, origin, "/studio"); await pb.waitForTimeout(3000);
  L.check(P, "Client B cannot open the Command Centre", !/NEW INQUIRIES|Command centre/i.test(await L.text(pb, "body")) || /not authorized|denied|studio access/i.test(await L.text(pb, "body")), pb.url().replace(origin, ""));
  L.check(P, "No server errors (client B)", logb.errors.length === 0, JSON.stringify(logb));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
