#!/usr/bin/env node
/*
 * Live verification against a DEPLOYED ORA site: the real Base44 backend, nothing stubbed.
 *
 *   node tests/live/live-verify.cjs <site-url> <base44-app-id> [outDir]                 # read-only checks
 *   LIVE_EMAIL=you@yourdomain LIVE_PHONE="+1 704 555 0100" \
 *   node tests/live/live-verify.cjs <site-url> <base44-app-id> [outDir] --submit-test-leads
 *
 * Read-only checks (always):
 *   1. Anonymous visitors cannot read StudioSetting (or the other private entities) through the
 *      Base44 API, and the page never carries the studio or owner email addresses.
 *   2. The seasonal greeting is decided in the first HTML: it never flashes in or out.
 *
 * With --submit-test-leads (creates two real projects, clearly labelled, and sends real email):
 *   3. Email-only lead with a real JPG and PDF uploaded anonymously to private storage.
 *   4. Phone-only lead.
 *   The script prints both project codes. The checks that need the studio inbox or a signed-in
 *   admin follow in the printed checklist (persistence in /studio, emails, private file retrieval).
 *
 * Use an inbox you control for LIVE_EMAIL. Each run counts toward the submission limit (5 per 15 min
 * per IP), so leave 15 minutes between repeated runs from the same connection.
 */
const path = require("node:path");
const fs = require("node:fs");
const { chromium, devices } = require("playwright");

const args = process.argv.slice(2);
const SUBMIT = args.includes("--submit-test-leads");
const [BASE_RAW, APP_ID, OUT_ARG] = args.filter((a) => !a.startsWith("--"));
if (!BASE_RAW || !APP_ID) {
  console.error("Usage: node tests/live/live-verify.cjs <site-url> <base44-app-id> [outDir] [--submit-test-leads]");
  process.exit(2);
}
const BASE = BASE_RAW.replace(/\/$/, "");
const OUT = OUT_ARG || path.join(process.cwd(), "live-results");
fs.mkdirSync(OUT, { recursive: true });
const FIXTURES = path.join(__dirname, "fixtures");

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok, detail: String(detail) });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};
const PRIVATE_KEYS = /studio_email|default_owner_email/;

async function anonymousAccess(request) {
  // Ask both the site (which proxies /api/apps) and the Base44 API host directly, with no token.
  const origins = [BASE, (process.env.BASE44_API_URL || "https://app.base44.com").replace(/\/$/, "")];
  for (const entity of ["StudioSetting", "SubmissionThrottle", "Project", "ProjectFile", "ClientProfile"]) {
    const seen = [];
    let refused = 0;
    let leaked = false;
    for (const origin of origins) {
      let res;
      try {
        res = await request.get(`${origin}/api/apps/${APP_ID}/entities/${entity}`, {
          headers: { Accept: "application/json" },
          failOnStatusCode: false,
        });
      } catch {
        seen.push(`${new URL(origin).host}: unreachable`);
        continue;
      }
      const body = await res.text();
      let rows = null;
      try {
        rows = JSON.parse(body);
      } catch {
        rows = null;
      }
      if (PRIVATE_KEYS.test(body) || /@[a-z0-9-]+\.[a-z]/i.test(body)) leaked = true;
      if (res.status() === 401 || res.status() === 403 || (Array.isArray(rows) && rows.length === 0)) refused += 1;
      seen.push(`${new URL(origin).host}: HTTP ${res.status()}${Array.isArray(rows) ? ` ${rows.length} rows` : ""}`);
    }
    check(`anonymous read of ${entity} is refused`, refused > 0 && !leaked, `${seen.join("; ")}${leaked ? " — CONTAINS PRIVATE DATA" : ""}`);
  }
}

async function firstHtmlAndFlash(browser) {
  const page = await browser.newPage();
  const html = await (await page.request.get(`${BASE}/`)).text();
  check("page HTML carries no private settings fields", !PRIVATE_KEYS.test(html));
  if (process.env.STUDIO_EMAIL) check("page HTML does not contain the studio notification address", !html.includes(process.env.STUDIO_EMAIL));
  const inFirstHtml = html.includes('aria-label="Seasonal greeting"');

  let appeared = false;
  let disappeared = false;
  await page.exposeFunction("oraGreeting", (present) => {
    if (present) appeared = true;
    else disappeared = true;
  });
  await page.addInitScript(() => {
    let last = null;
    new MutationObserver(() => {
      const present = !!document.querySelector('[aria-label="Seasonal greeting"]');
      if (last !== null && present !== last) window.oraGreeting?.(present);
      last = present;
    }).observe(document, { subtree: true, childList: true });
  });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  const onScreen = (await page.locator('[aria-label="Seasonal greeting"]').count()) > 0;
  check(
    `seasonal greeting decided in the first HTML (currently ${onScreen ? "shown" : "hidden"})`,
    inFirstHtml === onScreen && !(onScreen ? disappeared : appeared),
    `first HTML ${inFirstHtml}, on screen ${onScreen}`,
  );
  await page.screenshot({ path: path.join(OUT, "live-hero.png") });
  await page.close();
}

async function submitLead(browser, { label, contact, files }) {
  const context = await browser.newContext(label === "phone" ? { ...devices["iPhone 13"] } : { viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Begin your project/i }).first().click();
  await page.waitForTimeout(900);

  await page.getByText("Uniforms & team apparel").click();
  await page.getByText("T-shirts", { exact: true }).click();
  await page.getByText("50–99", { exact: true }).click();
  await page.getByText("Artwork ready").click();
  await page.getByRole("button", { name: /Continue to Your Preferences/i }).click();
  await page.waitForTimeout(900);

  await page.getByText("I have a vision. Guide me.").click();
  if (files.length) {
    await page.locator("input[type='file']").setInputFiles(files.map((f) => path.join(FIXTURES, f)));
    await page.waitForTimeout(6000);
    const attached = page.getByRole("list", { name: "Attached files" });
    for (const f of files) check(`[${label}] anonymous upload accepted: ${f}`, await attached.getByText(f).isVisible());
  }
  await page.getByLabel(/Anything else we should know/).fill(`ORA LIVE TEST (${label}) — automated verification, safe to delete.`);
  await page.getByRole("button", { name: /Continue to Let's Connect/i }).click();
  await page.waitForTimeout(900);

  await page.getByLabel("Your name").fill(`ORA Live Test ${label}`);
  await page.getByLabel("Email or phone").fill(contact);
  await page.waitForTimeout(6500); // the server refuses submissions completed implausibly fast
  const submitted = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/_serverFn/"), { timeout: 45000 }).catch(() => null);
  await page.getByRole("button", { name: /Send to the studio/i }).click();
  const throttle = (await submitted)?.headers()["x-ora-throttle"] || "missing";
  check(`[${label}] rate limiter counted the submission with the secret-keyed hash`, throttle.startsWith("counted; hmac; buckets=ip,contact,global"), `X-ORA-Throttle: ${throttle}`);
  const confirmed = page.getByText("Your vision is with the studio.");
  await confirmed.waitFor({ timeout: 30000 }).catch(() => {});
  const ok = await confirmed.isVisible();
  const code = ok ? ((await page.locator("body").textContent()).match(/ORA-\d{4}-\d{3,}/) || [""])[0] : "";
  const error = ok ? "" : await page.getByRole("alert").allTextContents().then((t) => t.join(" | "));
  check(`[${label}] lead saved and confirmed`, ok && code, ok ? code : error);
  await page.screenshot({ path: path.join(OUT, `live-${label}-confirmation.png`), fullPage: false });
  await context.close();
  return code;
}

(async () => {
  const browser = await chromium.launch();
  const request = (await browser.newContext()).request;
  console.log(`Live verification against ${BASE} (app ${APP_ID})\n`);

  await anonymousAccess(request);
  await firstHtmlAndFlash(browser);

  const codes = {};
  if (SUBMIT) {
    const email = process.env.LIVE_EMAIL;
    const phone = process.env.LIVE_PHONE;
    if (!email || !phone) throw new Error("--submit-test-leads needs LIVE_EMAIL and LIVE_PHONE");
    codes.email = await submitLead(browser, { label: "email", contact: email, files: ["live-test-artwork.jpg", "live-test-brief.pdf"] });
    codes.phone = await submitLead(browser, { label: "phone", contact: phone, files: [] });
  }
  await browser.close();

  fs.writeFileSync(path.join(OUT, "live-results.json"), JSON.stringify({ base: BASE, codes, results }, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} automated checks passed`);
  if (SUBMIT) {
    console.log(`
Now confirm by hand (signed in to /studio as an admin):
  [ ] ${codes.email || "email lead"}: in /studio with both files; each file opens (private signed link); studio alert email received; client confirmation received at ${process.env.LIVE_EMAIL}
  [ ] ${codes.phone || "phone lead"}: in /studio with the phone number; studio alert email received; activity log shows no client email was attempted
  [ ] Base44 dashboard → SubmissionThrottle: rows for this run, key is a 64-character hash (no IP addresses);\n      a submission from a second network (e.g. a phone on mobile data) has a different key
  [ ] Studio operations: open a project, change its stage, add a note, save Studio settings — all succeed
  [ ] Delete the two ORA LIVE TEST projects afterwards`);
  }
  process.exit(failed ? 1 : 0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
