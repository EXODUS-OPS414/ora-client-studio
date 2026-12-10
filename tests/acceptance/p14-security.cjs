// Phase 14 (scenario 11): no cross-client access, no studio access for clients, private-by-default
// whiteboard, and an email deep link with an anchor survives sign-in.
const { chromium, devices } = require("playwright"); const L = require("./lib.cjs"); const P = "14 security";
(async () => {
  const b = await chromium.launch(); const { a: A, b: B } = L.codes();
  const cb = await L.signIn(b, "b", { ...devices["iPhone 13"] }); const origin = cb.origin; const log = L.watch(cb.page);
  await L.go(cb.page, origin, `/projects/${A}`); await cb.page.waitForTimeout(4000);
  const t = await L.text(cb.page, "body");
  L.check(P, "Client B opening client A's project sees not found, nothing of A's", /not found|can't find|cannot find|no project/i.test(t) && !/ORA QA Org A/.test(t), t.slice(0, 160));
  await L.go(cb.page, origin, "/studio"); await cb.page.waitForTimeout(4000);
  const s = await L.text(cb.page, "body");
  L.check(P, "Client B cannot open the Command Centre", !/What needs attention today/.test(s), s.slice(0, 120));
  await L.go(cb.page, origin, "/whiteboard"); await cb.page.waitForTimeout(3000);
  const w = await L.text(cb.page, "body");
  L.check(P, "Client whiteboard shows no internal or project notes", !/QA internal|supplier lead time|thread colour/.test(w), w.slice(0, 160));
  await L.go(cb.page, origin, `/projects/${B}`); await L.until(cb.page, new RegExp(B));
  const own = await L.text(cb.page);
  L.check(P, "Client B's own project carries no internal cost, margin or supplier data", !/Internal cost|margin|Supplier|Profitability|154\.00/.test(own));
  L.check(P, "No server errors on client B's pages (refusals are 404s, not 500s)", !log.fails.some((f) => /^5/.test(f)) && log.errors.length === 0, JSON.stringify(log));
  // Signed-out: an email link to #payment goes through sign-in and lands back on the card.
  const anon = await b.newContext({ viewport: { width: 1280, height: 860 } }); const ap = await anon.newPage();
  const pv = JSON.parse(require("fs").readFileSync(require("path").join(L.OUT, "links.json"), "utf8"));
  const token = new URL(pv.links[Object.keys(pv.links)[0]]).searchParams.get("_preview_token");
  await ap.goto(`${origin}/projects/${A}?tab=overview&_preview_token=${token}&base44_data_env=dev#payment`, { waitUntil: "load", timeout: 120000 });
  // The dev-mode preview takes 10–15 s to hydrate before the app redirects: wait for the sign-in page, not a fixed time.
  await ap.waitForURL(/login/, { timeout: 60000 }).catch(() => {});
  // The preview gate nests the return address inside its own sign-in URL, encoded twice: decode fully.
  let loginUrl = ap.url(); for (let i = 0; i < 3; i++) loginUrl = decodeURIComponent(loginUrl);
  L.check(P, "Signed-out deep link goes to sign-in carrying the project, tab and #payment", /login/.test(loginUrl) && new RegExp(`/projects/${A}\\?tab=overview[^]*#payment`).test(loginUrl), loginUrl.replace(/^.*return(?:_url|To)=/, "…").slice(0, 200));
  await anon.close(); await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
