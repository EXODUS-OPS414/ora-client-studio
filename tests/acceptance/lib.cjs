const fs = require("fs"); const path = require("path"); const { signIn, go, hydrated, EMAIL, OUT } = require("./auth.cjs");
const RES = path.join(OUT, "results.json");
const results = fs.existsSync(RES) ? JSON.parse(fs.readFileSync(RES, "utf8")) : [];
function check(phase, name, ok, detail = "") { const r = { phase, name, ok: !!ok, detail: String(detail).slice(0, 300), at: new Date().toISOString() }; const i = results.findIndex((x) => x.phase === phase && x.name === name); if (i >= 0) results[i] = r; else results.push(r); fs.writeFileSync(RES, JSON.stringify(results, null, 1)); console.log((ok ? "PASS " : "FAIL ") + phase + " · " + name + (detail ? " — " + String(detail).slice(0, 160) : "")); return !!ok; }
function watch(page) { const log = { fails: [], errors: [] }; page.on("response", (r) => { if (r.url().includes("_serverFn") && r.status() >= 400) log.fails.push(r.status() + " " + r.url().split("_serverFn/")[1]?.slice(0, 60)); }); page.on("pageerror", (e) => log.errors.push(e.message.slice(0, 200))); return log; }
const text = async (page, sel = "main") => (await page.locator(sel).first().innerText().catch(() => "")).replace(/\s+/g, " ");
// Open a CommandAction by its title, fill fields by label, confirm, submit; wait for it to close.
async function act(page, title, fields = {}, { confirm = false, submit, timeout = 60000 } = {}) {
  const btn = page.getByRole("button", { name: title, exact: true }).first(); await btn.scrollIntoViewIfNeeded(); await btn.click();
  const box = page.locator("div.border.p-4", { has: page.getByText(title, { exact: true }) }).first(); await box.waitFor({ timeout: 10000 });
  for (const [label, value] of Object.entries(fields)) { const el = box.getByLabel(label, { exact: false }).first(); const type = await el.getAttribute("type"); if (type === "checkbox") { if (value) await el.check(); } else await el.fill(String(value)); }
  if (confirm) await box.locator("input[type=checkbox]").last().check();
  const sub = submit ? box.getByRole("button", { name: submit, exact: true }) : box.locator("button[type=submit]"); await sub.click();
  await box.waitFor({ state: "detached", timeout }).catch(() => {});
  let still = await box.isVisible().catch(() => false);
  // Base44's platform limit (entity_list: 210 per minute per caller) can refuse a save during the
  // suite's rapid clicking. The form says how long to wait and offers Try again: do that once, as a
  // person would, and log it so the report shows every occurrence.
  const limited = still ? (await box.innerText().catch(() => "")).match(/Rate limit exceeded[^]*?Retry after (\d+)s/) : null;
  if (limited) {
    console.log(`NOTE rate-limited by Base44 on "${title}"; waiting ${limited[1]}s and trying again`);
    fs.appendFileSync(path.join(OUT, "rate-limits.log"), `${new Date().toISOString()} ${title} ${limited[1]}s\n`);
    await page.waitForTimeout((Number(limited[1]) + 2) * 1000);
    const again = box.getByRole("button", { name: /Try again/i }); await ((await again.count()) ? again.first() : sub).click();
    await box.waitFor({ state: "detached", timeout }).catch(() => {});
    still = await box.isVisible().catch(() => false);
  }
  // The error message sits at the end of the form, so keep the end of its text.
  return { ok: !still, error: still ? (await box.innerText().catch(() => "")).replace(/\s+/g, " ").slice(-280) : "" };
}
async function toast(page, re, timeout = 20000) { try { await page.getByText(re).first().waitFor({ timeout }); return true; } catch { return false; } }
const codes = () => JSON.parse(fs.readFileSync(path.join(OUT, "codes.json"), "utf8"));
const FIX = path.join(__dirname, "..", "live", "fixtures") + path.sep;
const shot = (name) => path.join(OUT, name);
module.exports = { signIn, go, hydrated, EMAIL, OUT, FIX, shot, check, watch, text, act, toast, codes };
// Wait for text to appear. If the page shows Base44's rate-limit message instead (the platform's
// shared read limit), wait as told and press Try again, as a person would, and log it. On a timeout,
// print what the page showed so a failure can be diagnosed.
module.exports.until = async (page, re, ms = 30000, sel = "main") => {
  const t0 = Date.now(); let deadline = t0 + ms; let retries = 0;
  while (Date.now() < deadline) {
    if (re.test(await text(page, sel))) return Date.now() - t0;
    const limited = retries < 2 ? (await text(page, "body")).match(/Rate limit exceeded[^]*?Retry after (\d+)s/) : null;
    if (limited) {
      retries += 1; const wait = (Number(limited[1]) + 2) * 1000;
      console.log(`NOTE rate-limited by Base44 while waiting for ${re}; waiting ${limited[1]}s and pressing Try again`);
      fs.appendFileSync(path.join(OUT, "rate-limits.log"), `${new Date().toISOString()} wait ${re} ${limited[1]}s\n`);
      await page.waitForTimeout(wait); deadline += wait;
      const again = page.getByRole("button", { name: /Try again/i }); if (await again.count()) await again.first().click().catch(() => {}); else await page.reload({ waitUntil: "load" }).catch(() => {});
      continue;
    }
    await page.waitForTimeout(250);
  }
  console.log(`DIAG waited ${ms}ms for ${re}; page showed: ${(await text(page, "body")).slice(0, 400)}`);
  return -1;
};
