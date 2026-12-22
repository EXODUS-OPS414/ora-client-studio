/* eslint-disable no-console */
// End-to-end check of the / intake landing in a real browser (desktop + mobile).
//
//   node tests/e2e/intake.e2e.cjs [baseUrl] [screenshotDir] [axePath]
//
// Runs against `npm run dev`. The two backend touchpoints are intercepted so the
// flow can be exercised without a linked Base44 app:
//   - Base44 private upload (UploadPrivateFile) → returns a fake private file_uri
//   - the submitLandingIntake server function → first an error, then a success
// The request payload sent to the server function is captured and asserted.
const { chromium, devices } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.argv[2] || "http://127.0.0.1:5173";
const OUT = process.argv[3] || path.join(__dirname, "../../docs/intake-review/previews");
const AXE = process.argv[4] || "";
fs.mkdirSync(OUT, { recursive: true });

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" +
    "1f15c4890000000d49444154789c6300010000050001" +
    "0d0a2db40000000049454e44ae426082",
  "hex",
);

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

async function run(label, contextOptions) {
  const browser = await chromium.launch();
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  let uploads = 0;
  await page.route(/UploadPrivateFile/, async (route) => {
    uploads += 1;
    await route.fulfill({ json: { file_uri: `private/intake/test-${uploads}.png` } });
  });

  let submitMode = "error";
  let submittedBody = "";
  await page.route(/_serverFn/, async (route) => {
    const body = route.request().postData() || "";
    if (!body.includes("project_type")) return route.continue();
    submittedBody = body;
    if (submitMode === "error") {
      return route.fulfill({ status: 400, contentType: "text/plain", body: "Submission rejected" });
    }
    // TanStack Start answers a server function with { result, error, context }.
    return route.fulfill({
      json: { context: {}, result: {
        project_code: "ORA-2026-0142",
        contact_kind: "phone",
        email_status: "not_applicable",
        response_hours: 24,
        business_hours: "Monday to Friday, 9am – 5pm",
        duplicate: false,
      } },
    });
  });

  const shot = async (name) => {
    await page.mouse.move(0, 0); // no hover states in previews
    await page.waitForTimeout(400); // let colour transitions settle
    await page.screenshot({ path: path.join(OUT, `${label}-${name}.png`) });
  };
  const t = (name) => `[${label}] ${name}`;

  // At 1200px and up the desktop hero replaces the opening frame; below it the original hero shows.
  const desktop = label === "desktop";
  const heroCta = page.getByRole("button", { name: desktop ? /Start a Project/i : /Begin your project/i }).first();
  const heroExplore = page.getByRole("link", { name: desktop ? /Explore our services/i : /Explore our studio/i }).first();

  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2000);
  await shot("01-hero");
  await page.screenshot({ path: path.join(OUT, `${label}-00-full-page.png`), fullPage: true });

  check(
    t("hook headline renders"),
    await page
      .getByRole("heading", { level: 1 })
      .textContent()
      .then((s) => (desktop ? /Ideation to\s*Creation\./ : /The vision is yours\.\s*The process is ours\./).test(s.replace(/\s+/g, " "))),
  );
  check(
    t("logo artwork loads"),
    desktop
      ? await page.locator(".ora9-logo").evaluate((el) => (getComputedStyle(el).maskImage || "").includes("ora-logo-transparent"))
      : await page.evaluate(() => [...document.images].some((img) => img.src.includes("ora-logo-cream") && img.naturalWidth > 0)),
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(t("no horizontal overflow"), overflow <= 0, `overflow ${overflow}px`);

  if (desktop) {
    // The new hero: the room photo actually decoded, and the old opening frame is out of the way.
    check(
      t("desktop hero shows the studio room"),
      await page.locator(".ora9-stage .room").evaluate((img) => img.naturalWidth >= 2000),
      "2048px source",
    );
    check(t("desktop hero shows both service links"), (await page.locator(".ora9-service").count()) === 2);
    check(t("legacy hero is not shown at desktop"), !(await page.locator(".ora9-legacy").isVisible()));
    check(t("start a project and explore our services are visible"), (await heroCta.isVisible()) && (await heroExplore.isVisible()));

    // Menu: a native dialog; Escape closes it and hands focus back to the trigger.
    const menuButton = page.getByRole("button", { name: /^Menu$/i });
    await menuButton.click();
    await page.waitForTimeout(200);
    check(t("menu dialog opens"), await page.locator("dialog.ora9-menu-dialog").isVisible());
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    check(
      t("menu closes on Escape and returns focus"),
      !(await page.locator("dialog.ora9-menu-dialog").isVisible()) && (await menuButton.evaluate((el) => el === document.activeElement)),
    );
  } else {
    check(t("desktop hero stays hidden below 1200px"), !(await page.locator(".ora9-shell").isVisible()));
  }

  check(t("explore link present"), await heroExplore.isVisible());

  // Explore → studio section
  await heroExplore.click();
  await page.waitForTimeout(800);
  check(t("explore link reaches studio section"), await page.locator("#studio").isVisible() && (await page.evaluate(() => location.hash)) === "#studio");
  await shot("02-studio-section");

  // Seasonal greeting is decided on the server: the first HTML already matches what the visitor sees,
  // so a disabled greeting can never flash in, and an enabled one never pops in late.
  const firstHtml = await (await page.request.get(BASE + "/")).text();
  const inFirstHtml = firstHtml.includes('aria-label="Seasonal greeting"');
  const onScreen = (await page.locator('[aria-label="Seasonal greeting"]').count()) > 0;
  check(t("seasonal greeting decided in the first HTML"), inFirstHtml === onScreen, `first HTML ${inFirstHtml}, on screen ${onScreen}`);

  // About us (desktop nav) → a section that exists on this page, never a missing page.
  const about = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: /About us/i });
  if (await about.isVisible()) {
    const href = await about.getAttribute("href");
    await page.evaluate(() => window.scrollTo(0, 0));
    await about.click();
    await page.waitForTimeout(800);
    check(t("about us reaches a live section"), href.startsWith("#") && (await page.locator(href).isVisible()), href);
  }

  // Begin
  await heroCta.click();
  await page.waitForTimeout(900);
  check(t("begin focuses Chapter I heading"), await page.evaluate(() => document.activeElement?.textContent === "Your Vision"));
  await shot("03-chapter-1-empty");

  // Validation
  await page.getByRole("button", { name: /Continue to Your Preferences/i }).click();
  await page.waitForTimeout(500);
  const errorCount = await page.locator("[id$='-error']").count();
  check(t("chapter I validation shows 4 errors"), errorCount === 4, `${errorCount} shown`);
  check(t("focus moves to first invalid question"), await page.evaluate(() => document.activeElement?.id === "q-project_type"));
  await shot("04-chapter-1-errors");

  // Keyboard: arrow keys move between native radios
  await page.locator("input[name='project_type']").first().focus();
  await page.keyboard.press("ArrowDown");
  check(t("radio group is keyboard operable"), await page.locator("input[name='project_type']").nth(1).isChecked());

  await page.getByText("Uniforms & team apparel").click();
  await page.getByText("T-shirts", { exact: true }).click();
  await page.getByText("Hoodies & sweats").click();
  await page.getByText("Not sure yet", { exact: true }).first().click();
  check(t("'Not sure yet' clears specific garments"), (await page.locator("input[name='garments']:checked").count()) === 1);
  await page.getByText("T-shirts", { exact: true }).click();
  await page.getByText("Hoodies & sweats").click();
  check(t("choosing a garment clears 'Not sure yet'"), (await page.locator("input[name='garments']:checked").count()) === 2);
  await page.getByText("50–99", { exact: true }).click();
  await page.getByText("Artwork ready").click();
  check(t("errors clear as answers are given"), (await page.locator("[id$='-error']").count()) === 0);
  await shot("05-chapter-1-complete");
  await page.getByRole("button", { name: /Continue to Your Preferences/i }).click();
  await page.waitForTimeout(900);

  // Chapter II
  check(t("advances to Chapter II"), await page.getByRole("heading", { level: 2, name: "Your Preferences" }).isVisible());
  await page.getByRole("button", { name: /Continue to Let's Connect/i }).click();
  await page.waitForTimeout(400);
  check(t("involvement is required"), await page.locator("#q-involvement-error").isVisible());
  await page.getByText("I have a vision. Guide me.").click();

  const fileInput = page.locator("input[type='file']");
  await fileInput.setInputFiles([{ name: "virus.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") }]);
  await page.waitForTimeout(300);
  check(t("unsupported file type refused in browser"), (await page.getByText("virus.exe isn't a supported format.").count()) === 1 && uploads === 0);
  await fileInput.setInputFiles([{ name: "ora-logo.png", mimeType: "image/png", buffer: PNG }]);
  await page.waitForTimeout(800);
  check(t("valid file uploads to private storage"), uploads === 1 && (await page.getByRole("list", { name: "Attached files" }).getByText("ora-logo.png").isVisible()));
  await page.getByLabel(/Anything else we should know/).fill("Navy and cream, embroidered left chest. Hoping for early spring.");
  await shot("06-chapter-2-complete");

  // Draft restore across reload
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  check(t("draft restored after reload"), (await page.getByText("Welcome back — your draft was restored").count()) === 1 && (await page.getByRole("heading", { level: 2, name: "Your Preferences" }).isVisible()));
  await page.locator("#begin").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: /Continue to Let's Connect/i }).click();
  await page.waitForTimeout(900);

  // Chapter III
  check(t("advances to Chapter III"), await page.getByRole("heading", { level: 2, name: "Let's Connect" }).isVisible());
  await page.getByLabel("Your name").fill("Jordan Ellis");
  await page.getByLabel("Email or phone").fill("jordan@");
  await page.getByRole("button", { name: /Send to the studio/i }).click();
  await page.waitForTimeout(400);
  check(t("invalid contact rejected"), await page.getByText("That doesn't look like an email or phone number.").isVisible());
  await page.getByLabel("Email or phone").fill("+1 (704) 555-0199");
  check(t("phone detected"), await page.getByText("We'll call or text you.").isVisible());
  const review = page.getByRole("region", { name: "Review your project" });
  check(t("review shows every answer"), (await review.textContent()).includes("Uniforms & team apparel") && (await review.textContent()).includes("1 attached") && (await review.textContent()).includes("50–99 pieces"));
  await shot("07-chapter-3-review");
  if (label === "desktop") await page.screenshot({ path: path.join(OUT, `${label}-07b-chapter-3-full.png`), fullPage: true });

  // Edit link returns to chapter I with answers intact
  await review.getByRole("button", { name: "Edit Your Vision" }).click();
  await page.waitForTimeout(800);
  check(t("edit returns to Chapter I with answers kept"), (await page.locator("input[name='garments']:checked").count()) === 2);
  await page.getByRole("button", { name: /Continue to Your Preferences/i }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: /Continue to Let's Connect/i }).click();
  await page.waitForTimeout(700);

  // Server refusal keeps the draft and explains
  await page.waitForTimeout(6000 - 0); // the server refuses submissions completed in under 6 seconds
  await page.getByRole("button", { name: /Send to the studio/i }).click();
  await page.waitForTimeout(1200);
  check(t("server error shown, answers kept"), (await page.getByRole("alert").filter({ hasText: "Submission rejected" }).count()) === 1 && (await page.getByLabel("Your name").inputValue()) === "Jordan Ellis");

  // Successful submission
  submitMode = "success";
  await page.getByRole("button", { name: /Send to the studio/i }).click();
  await page.waitForTimeout(1500);
  check(t("confirmation shows project reference"), await page.getByText("ORA-2026-0142").isVisible());
  check(t("confirmation receives focus"), await page.evaluate(() => /Your vision is with the studio/.test(document.activeElement?.textContent || "")));
  check(t("submitted payload has all chapters"), ["project_type", "uniforms", "Hoodies & sweats", "50–99", "Artwork ready", "guided", "private/intake/test-1.png", "Jordan Ellis", "+1 (704) 555-0199", "idempotency_key"].every((s) => submittedBody.includes(s)), `${submittedBody.length} bytes`);
  check(t("no budget field anywhere"), !/budget/i.test(submittedBody) && (await page.getByText(/budget/i).count()) <= 2);
  check(t("draft cleared after submission"), await page.evaluate(() => window.localStorage.getItem("ora-landing-intake-v1") === null));
  await shot("08-confirmation");

  if (AXE) {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(2200);
    await page.addScriptTag({ path: AXE });
    const scan = async () =>
      page.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] });
        return r.violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
      });
    const landing = await scan();
    check(t("axe WCAG 2.1 AA — landing + Chapter I"), landing.length === 0, landing.join("; "));
    await heroCta.click();
    await page.getByRole("button", { name: /Continue to Your Preferences/i }).click();
    await page.waitForTimeout(500);
    const withErrors = await scan();
    check(t("axe WCAG 2.1 AA — Chapter I with errors"), withErrors.length === 0, withErrors.join("; "));
  }

  check(t("no uncaught page errors"), pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  await browser.close();
}

(async () => {
  await run("desktop", { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run("mobile", { ...devices["iPhone 13"] });
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  fs.writeFileSync(path.join(OUT, "e2e-results.json"), JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})();