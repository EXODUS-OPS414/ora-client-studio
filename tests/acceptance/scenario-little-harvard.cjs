// Simulated acceptance scenario (TEST DATA ONLY): "Little Harvard Academy" orders 11 embroidered quarter-zips for $350.
// The customer side uses the controlled test account info+client-a@…; the real school is never contacted, no payment is processed,
// and no consultation is booked (so no calendar event is created). Writes .out/results.json — back it up first.
const { chromium, devices } = require("playwright"); const fs = require("fs"); const path = require("path"); const L = require("./lib.cjs");
const P = "LHA scenario"; const note = (name, detail) => L.check(P, "Observation: " + name, true, detail);
(async () => {
  const b = await chromium.launch();
  const c = await L.signIn(b, "a", { ...devices["iPhone 13"] }); const origin = c.origin; const cp = c.page; const lc = L.watch(cp);
  const ad = await L.signIn(b, "admin", { viewport: { width: 1440, height: 900 } }); const p = ad.page; const la = L.watch(p);
  const RESUME = process.argv[2] || ""; let code = RESUME;
  if (!RESUME) {
  // 1. Intake on a phone (school administrator).
  await L.go(cp, origin, "/"); await cp.evaluate(() => localStorage.clear()); await L.go(cp, origin, "/"); await cp.waitForTimeout(2000);
  await cp.getByRole("button", { name: /Begin your project/i }).first().click(); await cp.waitForTimeout(800);
  const qtyOptions = await cp.evaluate(() => [...document.querySelectorAll("input[type=radio]")].map((i) => i.closest("label")?.innerText.trim().split("\n")[0]).filter((t) => /\d|Not sure/.test(t || "")));
  const garmentOptions = await cp.evaluate(() => [...document.querySelectorAll("input[type=checkbox]")].map((i) => i.closest("label")?.innerText.trim().split("\n")[0]));
  note("Quantity choices offered at intake", qtyOptions.join(" · ") + " — none fits 11 pieces");
  note("Garment choices offered at intake", garmentOptions.join(" · ") + " — no quarter-zip; no decoration (embroidery) question");
  const grp = (re) => cp.getByRole("group", { name: re });
  await grp(/What are we creating/i).getByText("Uniforms & team apparel").click();
  await grp(/Which garments/i).getByText("Hoodies & sweats", { exact: true }).click();
  await grp(/how many/i).getByText("Not sure yet", { exact: true }).click();
  await grp(/Where is it today/i).getByText("Artwork ready").click();
  await cp.getByRole("button", { name: /Continue to Your Preferences/i }).click(); await cp.waitForTimeout(800);
  await cp.getByText("I have a vision. Guide me.").click();
  await cp.getByLabel(/Anything else we should know/).fill("SIMULATED TEST — Little Harvard Academy. 11 embroidered quarter-zips (navy), school crest left chest, staff sizes S–XL. Budget $350 total. Not a real order.");
  await cp.getByRole("button", { name: /Continue to Let's Connect/i }).click(); await cp.waitForTimeout(800);
  const ch3 = await L.text(cp); note("Contact chapter fields", (ch3.match(/LET'S CONNECT[^]{0,400}/i) || [""])[0].slice(0, 300));
  await cp.getByLabel("Your name").fill("Little Harvard Academy (SIMULATED)"); await cp.getByLabel("Email or phone").fill("info+client-a@oracollectivestudios.com");
  await cp.waitForTimeout(6500); await cp.getByRole("button", { name: /Send to the studio/i }).click();
  const done = cp.getByText("Your vision is with the studio."); await done.waitFor({ timeout: 90000 });
  code = ((await cp.locator("body").textContent()).match(/ORA-\d{4}-\d{3,}/) || [""])[0];
  L.check(P, "Inquiry submitted from a phone", !!code, code); fs.writeFileSync(path.join(L.OUT, "codes-lha.json"), JSON.stringify({ lha: code }));
  const conf = await L.text(cp); note("Confirmation screen tells the customer how to follow the project", (conf.match(/Your vision is with the studio[^]{0,300}/) || [""])[0]);
  // 2. Studio review and quote ($350 for 11 pieces).
  await L.go(p, origin, `/studio/projects/${code}`); await L.until(p, /Record review outcome/);
  const brief = await L.text(p); note("Studio sees the brief as submitted", (brief.match(/CLIENT AND BRIEF[^]{0,400}/i) || [""])[0].slice(0, 300));
  L.check(P, "Review recorded", (await L.act(p, "Record review outcome", { "Review outcome": "Small staff order (11) — below the 20-piece minimum shown at intake; accepted as an embroidery-only job.", "Next action": "Send quote: 11 quarter-zips, embroidered crest" })).ok);
  await L.go(p, origin, `/studio/projects/${code}?tab=quotes`); await L.until(p, /Line items/);
  await p.locator("#q-valid").fill(new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10));
  await p.getByLabel("Item 1 description").fill("Navy quarter-zip pullover, embroidered school crest (left chest)");
  await p.getByLabel("Item 1 quantity").fill("11"); await p.getByLabel("Item 1 unit price").fill("31.82");
  await p.locator("#q-discount").fill("0.02"); await p.locator("#q-deposit_percent").fill("50"); await p.locator("#q-internal_cost").fill("214");
  await p.locator("#q-lead").fill("2–3 weeks after artwork approval");
  await p.locator("#q-message").fill("Thank you, Little Harvard Academy. Embroidery digitizing is included.");
  await p.getByRole("button", { name: /Review and send/ }).click();
  const confirm = await L.text(p); L.check(P, "Quote total is exactly $350.00 (11 × $31.82 less $0.02)", /\$350\.00/.test(confirm), (confirm.match(/Send quote v1[^?]*\?/) || [""])[0]);
  note("$350 ÷ 11 is not a whole cent", "11 × $31.82 = $350.02, so a $0.02 discount line is needed to hit $350 exactly; the quote has no lump-sum or ‘package price’ line");
  await p.getByRole("button", { name: "Send to client", exact: true }).click(); L.check(P, "Quote sent", (await L.until(p, new RegExp(code + " · [^]*?QUOTE ISSUED", "i"), 40000)) >= 0);
  }
  // 3. Customer accepts on the phone.
  await L.go(cp, origin, `/projects/${code}?tab=approvals`); await L.until(cp, /Accept…/, 90000);
  const q = await L.text(cp); L.check(P, "Customer sees $350.00 with deposit $175.00, no internal cost", /350\.00/.test(q) && /175\.00/.test(q) && !/214|Internal/.test(q), (q.match(/Deposit[^]{0,30}/) || [""])[0]);
  await cp.getByRole("button", { name: "Accept…" }).click(); await cp.getByRole("button", { name: "Accept quote", exact: true }).click();
  L.check(P, "Customer accepted", (await L.until(cp, /accepted/i, 40000)) >= 0);
  // 4. Deposit only (50%), then creative, proof, approval.
  await L.go(p, origin, `/studio/projects/${code}`); await L.until(p, /Record payment/);
  const pay = await L.act(p, "Record payment", { "Payment details": "SIMULATED: 50% deposit $175 by bank transfer. Balance $175 due before shipping.", "Amount received": "175" });
  L.check(P, "Deposit recorded", pay.ok, pay.error);
  const afterPay = await L.text(p); note("After a 50% deposit the status reads", (afterPay.match(new RegExp(code + " · [^]{0,80}")) || [""])[0] + " — no balance-due amount is tracked or shown");
  L.check(P, "Creative started", (await L.act(p, "Start creative development", { "Next action": "Digitize crest and send embroidery proof" })).ok);
  await L.go(p, origin, `/studio/projects/${code}?tab=files`); await p.locator("#studio-files input[type=file]").setInputFiles(L.FIX + "live-test-artwork.jpg"); await L.until(p, /live-test-artwork/, 60000);
  await L.go(p, origin, `/studio/projects/${code}?tab=approvals`); await L.until(p, /Files to send/i);
  await p.locator("#action-request_artwork_approval input[type=checkbox]").first().check(); await p.locator("#artwork-note").fill("Embroidery proof: crest 3.5 in wide, left chest, thread navy/gold.");
  await p.getByRole("button", { name: "Send for approval", exact: true }).click(); L.check(P, "Proof sent for approval", (await L.until(p, /CLIENT APPROVAL/i, 40000)) >= 0);
  await L.go(cp, origin, `/projects/${code}?tab=approvals`); await L.until(cp, /Approve…/);
  await cp.getByRole("button", { name: "Approve…" }).first().click(); await cp.getByRole("button", { name: "Approve artwork", exact: true }).click();
  L.check(P, "Customer approved the proof", (await L.until(cp, /approved/i, 40000)) >= 0);
  // 5. Production → QC → delivery (tracking only as free text) → completion.
  await L.go(p, origin, `/studio/projects/${code}?tab=approvals`); await L.until(p, /Production gate/i);
  const gate = await L.text(p, "#production-gate"); note("Production gate with only the deposit paid", gate.replace(/\s+/g, " ").slice(0, 200));
  await p.getByRole("button", { name: "Authorize production", exact: true }).first().click();
  const box = p.locator("div.border.p-4", { has: p.getByText("Authorize production", { exact: true }) }).first(); await box.locator("input[type=checkbox]").last().check(); await box.locator("button[type=submit]").click();
  L.check(P, "Production authorized", (await L.until(p, /PRODUCTION AUTHORIZED/i, 40000)) >= 0);
  const stages = [];
  for (let i = 0; i < 6; i++) {
    await L.go(p, origin, `/studio/projects/${code}?tab=production`); await L.until(p, /Move to |This project is complete/, 45000);
    const names = (await p.getByRole("button").allInnerTexts()).map((t) => t.trim()).filter((t) => /^Move to /.test(t)); if (!names.length) break;
    const fields = /Delivery/.test(names[0]) ? { "Message for the client's email": "SIMULATED: shipped via UPS Ground, tracking 1Z999AA10000000000 (test)." } : {};
    const r = await L.act(p, names[0], fields); stages.push(names[0].replace("Move to ", "") + (r.ok ? "" : " (failed)")); await p.waitForTimeout(2000);
  }
  L.check(P, "Production → QC → delivery → completion", /Completion$/.test(stages[stages.length - 1] || ""), stages.join(" → "));
  note("Shipping", "Carrier and tracking can only be typed into the delivery email message; there is no address, carrier or tracking field and no tracking link on the customer page");
  await L.go(cp, origin, `/projects/${code}`); await L.until(cp, /complete/i, 30000); const fin = await L.text(cp);
  L.check(P, "Customer page shows completion", /This project is complete/i.test(fin), fin.slice(0, 200));
  note("Customer page after completion", (/1Z999/.test(fin) ? "tracking text visible" : "tracking number NOT visible on the project page") + "; delivery confirmation by the customer: " + (/confirm (receipt|delivery)|mark(ed)? (as )?received|I received|got (it|my order)/i.test(fin) ? "offered" : "not offered") + "; reorder: " + (/reorder|order again/i.test(fin) ? "offered" : "not offered"));
  await cp.screenshot({ path: L.shot("lha-customer-complete-phone.png"), fullPage: true }); await L.go(p, origin, `/studio/projects/${code}?tab=activity`); await p.screenshot({ path: L.shot("lha-studio-activity.png"), fullPage: true });
  L.check(P, "No server errors", [lc, la].every((l) => l.fails.length === 0 && l.errors.length === 0), JSON.stringify([lc, la]));
  await b.close();
})().catch((e) => { console.error("ERROR", String(e.message).split("\n")[0]); process.exit(1); });
