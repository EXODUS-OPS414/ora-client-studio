// Fresh one-time sign-in (ott lasts ~60s) for one email onto the branch preview with TEST data.
const { execFileSync } = require("child_process"); const fs = require("fs"); const path = require("path");
const OUT = path.join(__dirname, ".out"); fs.mkdirSync(OUT, { recursive: true });
const EMAIL = { admin: "admin", a: "info+client-a@oracollectivestudios.com", b: "info+client-b@oracollectivestudios.com" };
async function signIn(browser, who, opts = {}, reuse) {
  execFileSync("python3", [path.join(__dirname, "signin.py"), EMAIL[who]], { cwd: __dirname, stdio: "ignore" });
  const { origin, links, admin } = JSON.parse(fs.readFileSync(path.join(OUT, "links.json"), "utf8"));
  const url = links[who === "admin" ? admin : EMAIL[who]];
  const ctx = reuse ? reuse.ctx : await browser.newContext(opts); const page = reuse ? reuse.page : await ctx.newPage();
  await page.goto(url, { waitUntil: "load", timeout: 120000 }); await page.waitForTimeout(5000);
  if (page.url().includes("app.base44.com/login")) throw new Error("sign-in failed for " + who);
  return { ctx, page, origin };
}
const hydrated = (page, timeout = 90000) => page.waitForFunction(() => { const el = document.querySelector("main") || document.querySelector("#root > *") || document.body.firstElementChild; return !!el && Object.keys(el).some((k) => k.startsWith("__react")); }, null, { timeout, polling: 500 });
const go = async (page, origin, path) => { const u = origin + path + (path.includes("?") ? "&" : "?") + "base44_data_env=dev"; // One retry for a sandbox stall; a page that times out twice still fails the run.
  try { await page.goto(u, { waitUntil: "load", timeout: 90000 }); } catch (e) { if (!/Timeout/.test(String(e.message))) throw e; console.error("retrying slow page", path); await page.goto(u, { waitUntil: "load", timeout: 120000 }); }
  await hydrated(page); await page.waitForTimeout(1500); };
module.exports = { signIn, go, hydrated, EMAIL, OUT };
