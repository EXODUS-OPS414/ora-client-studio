// The twelve release scenarios, driven end to end through the real command pipeline
// (runCommand → plan → journal → notifications) against the in-memory Base44 stand-in.
// Browser runs of the same journeys on the Test Data preview are in tests/acceptance/.
//   npm test
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { quoteTotals } from "../../src/lib/workflow-model.js";
import { clientProjectView, computeWorkload, isOwner, reorderProject, runCommand } from "../../src/lib/workflow.server.js";
import { clientA, cmd, fakeBase44, fresh, seedProject, studio, tomorrow } from "./support.mjs";

const clientB = { role: "client", email: "client-b@example.test", name: "Client B" };
const CHECKLIST = ["count", "garment", "placement", "finish", "defects", "packing"].map((key) => ({ key, label: key, ok: true }));

/** Drives one project: every step re-reads the project and sends the version it saw, as the UI does
 * (the studio view reports a project with no version yet, a legacy record, as version 0). */
function driver(sr, project) {
  const step = async (command, input = {}, actor = studio, extra = {}) => {
    const current = await fresh(sr, project);
    return runCommand(sr, { actor, command, project: current, input, command_id: cmd(), expected_version: current.state_version ?? 0, ...extra });
  };
  const must = async (command, input, actor) => {
    const result = await step(command, input, actor);
    assert.equal(result.ok, true, `${command}: ${result.code ?? ""} ${result.message ?? ""}`);
    return result;
  };
  return { step, must, now: () => fresh(sr, project) };
}

/** Review, a draft quote with these lines and terms, send it, and the client accepts. */
async function quoteAccepted(sr, project, { lines, quote = {} }) {
  const d = driver(sr, project);
  await d.must("review_inquiry", { outcome: "Clear brief", next_action: "Price it", next_action_due: tomorrow });
  const draft = { project_id: project.id, project_code: project.project_code, version: 1, status: "draft", currency: "USD", line_items: lines, ...quote };
  const created = await sr.entities.Quote.create({ ...draft, ...quoteTotals(draft) });
  await d.must("send_quote", { quote_id: created.id });
  const owner = { ...clientA, email: project.client_email };
  const res = await runCommand(sr, { actor: owner, command: "respond_quote", project: await fresh(sr, project), input: { quote_id: created.id, response: "approved" }, command_id: cmd() });
  assert.equal(res.ok, true, res.message);
  return { d, quote: await sr.entities.Quote.get(created.id), owner };
}

/** From payment satisfied: artwork sent and approved, production authorized, through to inspection. */
async function toInspection(sr, project, d, owner = clientA) {
  await d.must("start_creative", { next_action: "Concepts", next_action_due: tomorrow });
  const proof = await sr.entities.ProjectFile.create({ project_id: project.id, file_uri: `proof-${project.id}`, file_name: "proof.pdf", kind: "proof", uploaded_by_role: "studio" });
  await d.must("request_artwork_approval", { file_ids: [proof.id] });
  const approval = (await sr.entities.Approval.filter({ project_id: project.id, kind: "artwork", status: "pending" }))[0];
  const res = await runCommand(sr, { actor: owner, command: "respond_artwork", project: await fresh(sr, project), input: { approval_id: approval.id, decision: "approved" }, command_id: cmd() });
  assert.equal(res.ok, true, res.message);
  await d.must("authorize_production", {});
  await d.must("advance_production", { to: "production" });
  await d.must("advance_production", { to: "quality_inspection" });
  return proof;
}

const lha = [{ description: "Women's quarter-zip, left-chest embroidery", quantity: 11, pricing: "fixed", line_total: 350 }];

describe("release scenarios", () => {
  test("1 · LHA: 11 embroidered women's quarter-zips for $350, $175 deposit and $175 balance", async () => {
    const { sr, db, emails } = fakeBase44();
    const project = await seedProject(sr, { organization_name: "LHA", order_type: "organization", quantity_exact: 11, garment_categories: ["Quarter-zips"], decoration_methods: ["embroidery"] });
    const { d, quote } = await quoteAccepted(sr, project, { lines: lha });
    assert.equal(quote.total, 350, "the package price is exactly $350");
    assert.equal(quote.discount ?? 0, 0, "no artificial discount");
    assert.equal(quote.deposit_amount, 175);
    assert.equal((await d.now()).payment_status, "deposit_due");

    await d.must("record_payment", { amount: 175, method: "square", reference: "SQ-LHA-DEP" });
    let p = await d.now();
    assert.equal(p.status, "payment_satisfied");
    assert.equal(p.balance_due, 175);

    await d.must("record_cost", { category: "garments", amount: 154, description: "11 × quarter-zip" });
    await d.must("record_cost", { category: "decoration", amount: 60, description: "Embroidery" });
    await toInspection(sr, project, d);
    await d.must("record_qc", { result: "passed", checklist: CHECKLIST });
    await d.must("set_schedule", { fulfilment_method: "pickup" });
    assert.equal((await d.step("advance_production", { to: "delivery" })).code, "payment_required", "no pickup with $175 outstanding");

    await d.must("record_payment", { amount: 175, method: "square", reference: "SQ-LHA-BAL" });
    p = await d.now();
    assert.equal(p.payment_status, "paid_in_full");
    assert.equal(p.paid_total, 350);
    assert.equal(p.balance_due, 0);
    await d.must("advance_production", { to: "delivery" });
    await d.must("schedule_pickup", { pickup_start: "2026-12-18T16:00:00.000Z", pickup_location: "ORA studio" });
    await d.must("record_delivery", { note: "Collected, all 11 pieces checked" });
    assert.equal((await d.now()).status, "completed");

    const view = await clientProjectView(sr, await d.now());
    const json = JSON.stringify(view);
    assert.equal(view.finance.approved_total, 350);
    assert.equal(view.finance.paid, 350);
    assert.equal(view.finance.balance_due, 0);
    for (const secret of ["154", "gross_margin", "internal_cost", "estimated_costs", "Supplier margin"]) {
      assert.equal(json.includes(secret), false, `client view must not contain ${secret}`);
    }
    assert.ok(emails.some((e) => /ready for pickup/i.test(e.subject ?? "")));
    assert.equal(db.ProjectPayment.filter((x) => x.status !== "voided").length, 2);
  });

  test("2 · a single garment for an individual, paid in full upfront", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr, { order_type: "individual", quantity_exact: 1, garment_categories: ["Jackets"] });
    const { d, quote } = await quoteAccepted(sr, project, {
      lines: [{ description: "Custom embroidered jacket", quantity: 1, unit_price: 145 }],
      quote: { payment_terms: "full_upfront", terms_reason: "Single custom piece: paid before ordering" },
    });
    assert.equal(quote.total, 145);
    assert.equal(quote.deposit_amount, 145, "full upfront: the deposit is the total");
    await d.must("record_payment", { amount: 72.5, method: "card", reference: "CARD-1" });
    assert.equal((await d.now()).status, "quote_accepted", "half is not enough under full-upfront terms");
    await d.must("record_payment", { amount: 72.5, method: "card", reference: "CARD-2" });
    const p = await d.now();
    assert.equal(p.status, "payment_satisfied");
    assert.equal(p.payment_status, "paid_in_full");
  });

  test("3 · a multi-garment organization order: per-piece and package lines total exactly", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr, { order_type: "organization", organization_name: "Riverside Youth League", garment_categories: ["Polos", "Hats", "Hoodies"] });
    const { d, quote } = await quoteAccepted(sr, project, {
      lines: [
        { description: "Staff polo, embroidered", quantity: 24, unit_price: 28.5 },
        { description: "Coach hat, embroidered", quantity: 12, unit_price: 19 },
        { description: "Hoodie bundle (30 pieces, two-colour print)", quantity: 30, pricing: "fixed", line_total: 900 },
      ],
    });
    assert.equal(quote.subtotal, 24 * 28.5 + 12 * 19 + 900);
    assert.equal(quote.total, 1812);
    assert.equal(quote.deposit_amount, 906);
    await d.must("record_payment", { amount: 906, method: "check", reference: "CHK-2201" });
    assert.equal((await d.now()).status, "payment_satisfied");
  });

  test("4 · premium development: two included revision rounds, a paid third, and a sample order", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr, { purpose: "brand_development", decoration_methods: ["custom_development"] });
    const { d } = await quoteAccepted(sr, project, {
      lines: [
        { description: "Development: pattern, tech pack, two revision rounds", quantity: 1, pricing: "fixed", line_total: 1200 },
        { description: "Pre-production sample", quantity: 1, pricing: "fixed", line_total: 250 },
      ],
    });
    await d.must("record_payment", { amount: 725, method: "bank_transfer", reference: "TRF-DEV-1" });
    await d.must("save_supplier_order", { role: "other", supplier_name: "Sample room", reference: "SMP-01", status: "ordered", expected_at: "2026-12-20" });
    await d.must("start_creative", { next_action: "First concepts", next_action_due: tomorrow });
    let pending;
    const send = async (name) => {
      const file = await sr.entities.ProjectFile.create({ project_id: project.id, file_uri: name, file_name: `${name}.pdf`, kind: "proof", uploaded_by_role: "studio" });
      await d.must("request_artwork_approval", { file_ids: [file.id] });
      pending = (await sr.entities.Approval.filter({ project_id: project.id, status: "pending" })).find((a) => ["artwork", "revision"].includes(a.kind));
    };
    await send("concept");
    for (const round of [1, 2]) {
      const r = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: await d.now(), input: { approval_id: pending.id, decision: "changes_requested", note: `Round ${round}` }, command_id: cmd() });
      assert.equal(r.ok, true, r.message);
      await send(`r${round}`);
    }
    const refused = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: await d.now(), input: { approval_id: pending.id, decision: "changes_requested", note: "Round 3" }, command_id: cmd() });
    assert.equal(refused.code, "extra_round_acceptance_required", "a third round is never silently included");
    const extra = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: await d.now(), input: { approval_id: pending.id, decision: "changes_requested", note: "Round 3", accept_extra: true }, command_id: cmd() });
    assert.equal(extra.ok, true);
    assert.equal(db.RevisionRound.find((r) => r.number === 3).included, false);
    await d.must("save_supplier_order", { supplier_order_id: db.SupplierOrder[0].id, role: "other", supplier_name: "Sample room", reference: "SMP-01", status: "received" });
    assert.equal(db.SupplierOrder[0].status, "received");
    assert.ok(db.SupplierOrder[0].received_at, "receipt date stamped");
  });

  test("5 · approved Net-30: production and release without payment, then the invoice falls due", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr, { organization_name: "Northside Academy" });
    const { d } = await quoteAccepted(sr, project, { lines: [{ description: "Polo", quantity: 40, unit_price: 25 }] });
    assert.equal((await d.step("set_payment_terms", { terms: "net30", reason: "District PO 4471" })).code, "terms_approval_required", "no automatic credit");
    await d.must("set_payment_terms", { terms: "net30", reason: "District PO 4471; approved by owner", approve: true });
    let p = await d.now();
    assert.equal(p.status, "payment_satisfied");
    assert.equal(p.payment_terms, "net30");
    assert.equal(p.terms_approved_by, studio.email);
    await toInspection(sr, project, d);
    await d.must("record_qc", { result: "passed", checklist: CHECKLIST });
    await d.must("set_schedule", { fulfilment_method: "shipping" });
    await d.must("advance_production", { to: "delivery" });
    await d.must("record_shipment", { carrier: "UPS", tracking_number: "1Z999AA10123456784" });
    await d.must("record_delivery", { note: "Carrier shows delivered" });
    p = await d.now();
    assert.equal(p.status, "completed");
    assert.ok(p.invoice_due_date, "a due date exists once delivered");
    const later = await computeWorkload(sr, { now: Date.parse(p.invoice_due_date) + 3 * 86400000 });
    assert.ok(later.queues.payments_due.some((i) => i.project_code === p.project_code && /Overdue/.test(i.reason)), "overdue invoice appears in Payments due");
  });

  test("6 · cancelled after the deposit, with a partial refund on the ledger", async () => {
    const { sr, emails } = fakeBase44();
    const project = await seedProject(sr);
    const { d } = await quoteAccepted(sr, project, { lines: lha });
    await d.must("record_payment", { amount: 175, method: "square", reference: "SQ-CAN-1" });
    await d.must("cancel_project", { reason: "Client event cancelled", notify_client: true, client_message: "We're sorry your event was cancelled." });
    assert.equal((await d.now()).status, "cancelled");
    assert.equal((await d.step("record_refund", { amount: 200, method: "square", reference: "RF-1", reason: "Too much" })).code, "invalid_input", "never more than received");
    await d.must("record_refund", { amount: 100, method: "square", reference: "RF-1", reason: "Deposit less garment cost already incurred" });
    const p = await d.now();
    // paid_total is what the studio holds: received less refunded. The ledger keeps both entries.
    assert.equal(p.paid_total, 75);
    assert.equal(p.refunded_total, 100);
    const ledger = (await sr.entities.ProjectPayment.filter({ project_id: p.id })).map((e) => [e.kind, e.amount, e.reference]);
    assert.deepEqual(ledger, [["payment", 175, "SQ-CAN-1"], ["refund", 100, "RF-1"]]);
    const view = await clientProjectView(sr, p);
    assert.equal(view.finance.refunded, 100);
    assert.ok(emails.some((e) => /closed/i.test(e.subject ?? "")));
  });

  test("7 · a production delay moves the promised date, tells the client and shows as late", async () => {
    const { sr, emails } = fakeBase44();
    const project = await seedProject(sr);
    const { d } = await quoteAccepted(sr, project, { lines: lha });
    await d.must("record_payment", { amount: 175, method: "cash", reference: "CASH-1" });
    await d.must("set_schedule", { promised_date: "2026-12-15", fulfilment_method: "pickup" });
    assert.equal((await d.step("set_schedule", { promised_date: "2026-12-20" })).code, "use_delay", "a later date is a delay, not an edit");
    await d.must("record_delay", { promised_date: "2026-12-22", reason: "Blank stock late from supplier", client_message: "Your quarter-zips arrive from our supplier on the 19th; new date the 22nd." });
    const p = await d.now();
    assert.equal(String(p.confirmed_delivery).slice(0, 10), "2026-12-22");
    assert.equal(p.delay_count, 1);
    const notice = emails.find((e) => /delivery date/i.test(e.subject ?? ""));
    assert.ok(notice, "client emailed");
    assert.match(notice.body, /2026-12-22/);
    const late = await computeWorkload(sr, { now: Date.parse("2026-12-21T12:00:00Z") });
    assert.ok(late.queues.late.some((i) => i.project_code === p.project_code), "due within two days: at risk");
    const view = await clientProjectView(sr, p);
    assert.equal(view.delivery.promised_date, "2026-12-22");
  });

  test("8 · a failed inspection returns to production; release only after a passed one", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    const { d } = await quoteAccepted(sr, project, { lines: lha });
    await d.must("record_payment", { amount: 350, method: "square", reference: "SQ-FULL" });
    await toInspection(sr, project, d);
    const failed = CHECKLIST.map((item) => (item.key === "placement" ? { ...item, ok: false } : item));
    await d.must("record_qc", { result: "failed", checklist: failed, notes: "Logo 1 cm low on 3 pieces" });
    let p = await d.now();
    assert.equal(p.status, "production");
    assert.equal(p.qc_status, "failed");
    assert.match(p.next_action, /Rework/);
    await d.must("advance_production", { to: "quality_inspection" });
    await d.must("record_qc", { result: "passed", checklist: CHECKLIST, notes: "Re-embroidered pieces checked" });
    p = await d.now();
    assert.equal(p.qc_status, "passed");
    assert.deepEqual(db.QualityCheck.map((q) => [q.attempt, q.result]), [[1, "failed"], [2, "passed"]]);
  });

  test("9 · shipment is blocked while a balance is outstanding, and the project waits in Payments due", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr);
    const { d } = await quoteAccepted(sr, project, { lines: lha });
    await d.must("record_payment", { amount: 175, method: "square", reference: "SQ-DEP" });
    await toInspection(sr, project, d);
    await d.must("record_qc", { result: "passed", checklist: CHECKLIST });
    await d.must("set_schedule", { fulfilment_method: "shipping" });
    assert.equal((await d.step("advance_production", { to: "delivery" })).code, "payment_required");
    assert.equal((await d.step("record_shipment", { carrier: "UPS", tracking_number: "1Z1" })).code, "invalid_state", "nothing ships from inspection");
    assert.equal((await d.step("record_delivery", { note: "x" })).code, "invalid_state", "nor can it be completed");
    const work = await computeWorkload(sr);
    const due = work.queues.payments_due.find((i) => i.project_code === project.project_code);
    assert.ok(due, "listed in Payments due");
    assert.equal(due.anchor, "balance");
  });

  test("10 · completed, then reordered: same specs and approved artwork, pricing quoted afresh", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr, { order_type: "organization", organization_name: "LHA", quantity_exact: 11, quantity_range: "11 pieces", garment_categories: ["Quarter-zips"], decoration_methods: ["embroidery"], fulfilment_method: "pickup" });
    await sr.entities.ProjectLineItem.create({ project_id: project.id, garment_category: "Quarter-zips", quantity: "11", sort_order: 0 });
    const { d } = await quoteAccepted(sr, project, { lines: lha });
    await d.must("record_payment", { amount: 350, method: "square", reference: "SQ-ALL" });
    const proof = await toInspection(sr, project, d);
    await d.must("record_qc", { result: "passed", checklist: CHECKLIST });
    await d.must("advance_production", { to: "delivery" });
    await d.must("record_delivery", { note: "Collected" });
    const source = await d.now();
    assert.equal(source.status, "completed");

    const data = { project_id: source.id, command_id: "reorder-lha-0001", quantity: 15 };
    const first = await reorderProject(sr, { source, user: { email: clientA.email }, studio: false, data });
    const again = await reorderProject(sr, { source, user: { email: clientA.email }, studio: false, data });
    assert.equal(first.ok, true);
    assert.equal(again.replayed, true, "a second tap is not a second order");
    const copy = db.Project.find((p) => p.project_code === first.project_code);
    assert.equal(copy.status, "inquiry_received", "starts over at review and quoting");
    assert.equal(copy.reorder_of_code, source.project_code);
    assert.deepEqual(copy.garment_categories, ["Quarter-zips"]);
    assert.deepEqual(copy.decoration_methods, ["embroidery"]);
    assert.equal(copy.quantity_exact, 15);
    assert.equal(copy.quantity_range, "15 pieces");
    assert.equal(copy.client_link_status, "confirmed");
    assert.equal(db.Quote.filter((q) => q.project_id === copy.id).length, 0, "no old price carried over");
    assert.ok(db.ProjectFile.some((f) => f.project_id === copy.id && f.file_uri === proof.file_uri), "approved artwork carried over");
    const open = await seedProject(sr);
    assert.equal((await reorderProject(sr, { source: open, user: studio, studio: true, data: { project_id: open.id, command_id: "reorder-open-0001" } })).code, "invalid_state");
  });

  test("11 · no access across clients or projects, and no client action before ownership is proven", async () => {
    const { sr, db } = fakeBase44();
    const projectA = await seedProject(sr);
    const projectB = await seedProject(sr, { client_email: clientB.email, client_name: "Client B" });
    assert.equal(isOwner(clientA, projectA), true);
    assert.equal(isOwner(clientB, projectA), false);
    assert.equal(isOwner(clientA, projectB), false);
    await assert.rejects(runCommand(sr, { actor: clientB, command: "report_issue", project: projectA, input: { category: "quality", description: "x" }, command_id: cmd() }), { status: 404 });
    await assert.rejects(runCommand(sr, { actor: clientA, command: "record_payment", project: projectA, input: { amount: 1, method: "cash", reference: "x" }, command_id: cmd() }), { status: 400 });
    const unconfirmed = await seedProject(sr, { client_link_status: "pending" });
    assert.equal(isOwner(clientA, unconfirmed), false, "the same email alone is not ownership");
    await assert.rejects(runCommand(sr, { actor: clientA, command: "send_message", project: unconfirmed, input: { message: "hi" }, command_id: cmd() }), { status: 404 });
    assert.equal(db.ProjectEvent?.length ?? 0, 0, "nothing written by any refused attempt");
    const viewB = JSON.stringify(await clientProjectView(sr, projectB));
    assert.equal(viewB.includes(projectA.project_code), false);
  });

  test("12 · a legacy inquiry with no version, link status or order fields works with the new code", async () => {
    const { sr } = fakeBase44();
    const legacy = await sr.entities.Project.create({
      project_code: "ORA-2026-0009",
      title: "Legacy uniforms",
      status: "inquiry_received",
      client_name: "Legacy Client",
      client_email: "legacy@example.test",
      quantity_range: "50–99",
      garment_categories: ["Hoodies & sweats"],
    });
    assert.equal(legacy.state_version, undefined);
    const work = await computeWorkload(sr);
    assert.ok(work.queues.new.some((i) => i.project_code === legacy.project_code));
    const d = driver(sr, legacy);
    await d.must("review_inquiry", { outcome: "Old inquiry reviewed", next_action: "Call the client", next_action_due: tomorrow });
    let p = await d.now();
    assert.equal(p.status, "scope_review");
    assert.equal(p.state_version, 1);
    const view = await clientProjectView(sr, p);
    assert.equal(view.project.quantity_label, "50–99", "the old range is shown as it was");
    const legacyClient = { role: "client", email: "legacy@example.test" };
    assert.equal(isOwner(legacyClient, p), false, "unconfirmed until invited or attested");
    await d.must("confirm_client_email", { reason: "Confirmed by phone on 9 Dec" });
    p = await d.now();
    assert.equal(p.client_link_status, "confirmed");
    assert.equal(p.client_confirmed_via, "studio_attestation");
    assert.equal(isOwner(legacyClient, p), true);
  });
});

describe("explained exceptions", () => {
  test("a quote below the margin target is sent only with a reason, which joins the project history", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    const d = driver(sr, project);
    await d.must("review_inquiry", { outcome: "ok", next_action: "Price", next_action_due: tomorrow });
    const draft = { project_id: project.id, project_code: project.project_code, version: 1, status: "draft", currency: "USD", line_items: lha, estimated_costs: { garments: 200, decoration: 60 } };
    const quote = await sr.entities.Quote.create({ ...draft, ...quoteTotals(draft) });
    const refused = await d.step("send_quote", { quote_id: quote.id });
    assert.equal(refused.code, "missing_input");
    assert.match(refused.message, /below the 35% margin target \(25\.7%\)/);
    await sr.entities.Quote.update(quote.id, { margin_exception_reason: "Introductory price for a new school account" });
    await d.must("send_quote", { quote_id: quote.id });
    assert.equal((await d.now()).margin_exception_reason, "Introductory price for a new school account");
    assert.ok(db.ProjectEvent.some((e) => e.type === "margin_exception"));
  });
});
