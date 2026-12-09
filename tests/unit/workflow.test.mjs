// Unit tests for the project workflow: transition rules, idempotent commands, version checks,
// recovery of half-finished commands, notification retries and the client-safe view.
//   npm test
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { financeSummary, profitability } from "../../src/lib/finance-model.js";
import { checkCommand, clientStage, nextRevision, quoteTotals, safeStudioReturn, startsFrom } from "../../src/lib/workflow-model.js";
import {
  clientProjectView,
  computeWorkload,
  ensureAssignment,
  reconcileProject,
  redeemClaim,
  renderEmail,
  retryDelivery,
  runCommand,
} from "../../src/lib/workflow.server.js";

/* ---------------- in-memory Base44 stand-in ---------------- */

function fakeBase44({ emailFails = false } = {}) {
  const db = {};
  const emails = [];
  let seq = 0;
  let clock = Date.parse("2026-12-09T15:00:00Z");
  const table = (name) => (db[name] ??= []);
  const match = (row, query) =>
    Object.entries(query).every(([key, want]) => {
      const have = row[key];
      if (want && typeof want === "object" && !Array.isArray(want)) {
        if ("$in" in want) return want.$in.includes(have);
        if ("$ne" in want) return have !== want.$ne;
        if ("$lte" in want) return have <= want.$lte;
      }
      return have === want;
    });
  const sortRows = (list, sort) => {
    if (!sort) return list;
    const desc = sort.startsWith("-");
    const key = desc ? sort.slice(1) : sort;
    return [...list].sort((a, b) => (String(a[key] ?? "") < String(b[key] ?? "") ? -1 : String(a[key] ?? "") > String(b[key] ?? "") ? 1 : 0) * (desc ? -1 : 1));
  };
  const failures = {};
  const entity = (name) => ({
    async filter(query, options) {
      const found = sortRows(table(name).filter((row) => match(row, query)), options?.sort).slice(0, options?.limit ?? 1000);
      return options ? { items: found.map((r) => ({ ...r })) } : found.map((r) => ({ ...r }));
    },
    async list(options) {
      const all = sortRows(table(name), options?.sort).map((r) => ({ ...r }));
      return options ? { items: all } : all; // like the SDK: options give a page, none an array
    },
    async get(id) {
      const row = table(name).find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      return { ...row };
    },
    async create(record) {
      if (failures[`${name}.create`]?.()) throw new Error(`${name}.create failed`);
      clock += 1000;
      const row = { id: `${name}-${++seq}`, created_date: new Date(clock).toISOString(), updated_date: new Date(clock).toISOString(), ...record };
      table(name).push(row);
      return { ...row };
    },
    async update(id, patch) {
      if (failures[`${name}.update`]?.()) throw new Error(`${name}.update failed`);
      const row = table(name).find((r) => r.id === id);
      if (!row) throw Object.assign(new Error("not found"), { status: 404 });
      clock += 1000;
      Object.assign(row, patch, { updated_date: new Date(clock).toISOString() });
      return { ...row };
    },
    async delete(id) {
      db[name] = table(name).filter((r) => r.id !== id);
    },
    async count(query = {}) {
      return table(name).filter((row) => match(row, query)).length;
    },
  });
  const sr = {
    entities: new Proxy({}, { get: (_, name) => entity(name) }),
    integrations: {
      Core: {
        async SendEmail(payload) {
          if (typeof emailFails === "function" ? emailFails(payload) : emailFails) throw new Error("provider down");
          emails.push(payload);
          return { success: true };
        },
        async CreateFileSignedUrl({ file_uri }) {
          return { signed_url: `https://signed.test/${file_uri}` };
        },
      },
    },
    connectors: {
      async getConnection() {
        throw new Error("not connected");
      },
    },
  };
  table("StudioSetting").push({ id: "settings", studio_email: "studio@example.test", response_hours: 24 });
  return { sr, db, emails, failures, setEmailFails: (value) => (emailFails = value) };
}

const studio = { role: "studio", email: "admin@example.test", name: "Studio Admin" };
const clientA = { role: "client", email: "client-a@example.test", name: "Client A" };
let cmdSeq = 0;
const cmd = () => `cmd-${++cmdSeq}-xxxxxxxx`;

async function seedProject(sr, overrides = {}) {
  return sr.entities.Project.create({
    project_code: `ORA-2026-${String(++cmdSeq).padStart(4, "0")}`,
    title: "Team uniforms",
    status: "inquiry_received",
    client_name: "Client A",
    client_email: "client-a@example.test",
    internal_notes: "Supplier margin 40%",
    client_link_status: "confirmed",
    state_version: 0,
    ...overrides,
  });
}

const fresh = (sr, project) => sr.entities.Project.get(project.id);
const tomorrow = "2026-12-10T17:00:00.000Z";

async function toQuoteIssued(sr, project) {
  await runCommand(sr, { actor: studio, command: "review_inquiry", project: await fresh(sr, project), input: { outcome: "Clear brief", next_action: "Price it", next_action_due: tomorrow }, command_id: cmd(), expected_version: 0 });
  const quote = await sr.entities.Quote.create({
    project_id: project.id,
    project_code: project.project_code,
    version: 1,
    status: "draft",
    currency: "USD",
    line_items: [{ description: "Embroidered polo", quantity: 40, unit_price: 25 }],
    total: 1000,
    internal_cost: 600,
    internal_notes: "Use supplier B",
  });
  const p = await fresh(sr, project);
  const result = await runCommand(sr, { actor: studio, command: "send_quote", project: p, input: { quote_id: quote.id }, command_id: cmd(), expected_version: p.state_version });
  assert.equal(result.ok, true, result.message);
  return { quote: await sr.entities.Quote.get(quote.id) };
}

/* ---------------- model ---------------- */

describe("workflow model", () => {
  test("review requires an outcome and a next action", () => {
    const res = checkCommand("review_inquiry", { status: "inquiry_received" }, { outcome: "ok" });
    assert.equal(res.ok, false);
    assert.equal(res.code, "missing_input");
    assert.deepEqual(res.fields, ["next_action", "next_action_due"]);
    assert.equal(checkCommand("review_inquiry", { status: "inquiry_received" }, { outcome: "ok", next_action: "x", next_action_due: tomorrow }).to, "scope_review");
  });

  test("a hold needs a reason and a resolution, and resume returns to the held status", () => {
    assert.equal(checkCommand("hold_project", { status: "production" }, { reason: "Fabric" }).ok, false);
    assert.equal(checkCommand("hold_project", { status: "completed" }, { reason: "a", resolution: "b", next_action_due: tomorrow }).code, "invalid_state");
    const resume = checkCommand("resume_project", { status: "on_hold", hold_previous_status: "production" }, { note: "n", next_action: "a", next_action_due: tomorrow });
    assert.equal(resume.to, "production");
  });

  test("statuses cannot be skipped", () => {
    assert.equal(startsFrom("authorize_production", "scope_review"), false);
    assert.equal(startsFrom("authorize_production", "quote_issued"), false);
    // A payment can be recorded at any point, but it never moves a project that has no accepted quote.
    assert.equal(checkCommand("record_payment", { status: "quote_issued" }, { amount: 10, method: "cash", reference: "r1" }, { finance: { approved_total: 0 } }).to, null);
    assert.equal(checkCommand("advance_production", { status: "production" }, {}).to, "quality_inspection");
    assert.equal(checkCommand("advance_production", { status: "production" }, { to: "delivery" }).code, "stale");
  });

  test("production authorization needs the accepted quote, payment and approved artwork", () => {
    const project = { status: "client_approval", payment_recorded_at: "" };
    const res = checkCommand("authorize_production", project, {}, { acceptedQuote: { id: "q" }, latestArtworkApproval: { status: "pending" } });
    assert.equal(res.ok, false);
    assert.match(res.message, /payment not recorded/);
    assert.match(res.message, /artwork not approved/);
    const ok = checkCommand("authorize_production", { ...project, payment_recorded_at: "x" }, {}, { acceptedQuote: { id: "q" }, latestArtworkApproval: { status: "approved" } });
    assert.equal(ok.ok, true);
  });

  test("revision rounds beyond the allowance need the client's acceptance", () => {
    const project = { status: "client_approval", revision_allowance: 2 };
    const rounds = [{ status: "accepted" }, { status: "delivered" }];
    assert.deepEqual(nextRevision(project, rounds), { number: 3, allowance: 2, includedUsed: 2, included: false, remaining: 0 });
    const facts = { approval: { status: "pending", kind: "revision" }, rounds };
    assert.equal(checkCommand("respond_artwork", project, { approval_id: "a", decision: "changes_requested", note: "Bigger logo" }, facts).code, "extra_round_acceptance_required");
    assert.equal(checkCommand("respond_artwork", project, { approval_id: "a", decision: "changes_requested", note: "Bigger logo", accept_extra: true }, facts).ok, true);
    assert.equal(nextRevision({ revision_allowance: 0 }, []).included, false);
    assert.equal(nextRevision({}, []).allowance, 2);
  });

  test("quote totals are computed, not trusted", () => {
    const totals = quoteTotals({ line_items: [{ quantity: 3, unit_price: 10.005 }], discount: 5, shipping: 2, tax: 1, deposit_percent: 50 });
    assert.equal(totals.subtotal, 30.03);
    assert.equal(totals.total, 28.03);
    assert.equal(totals.deposit_amount, 14.02);
  });

  test("return links stay inside the studio", () => {
    assert.equal(safeStudioReturn("/studio/queues/new?q=a"), "/studio/queues/new?q=a");
    assert.equal(safeStudioReturn("https://evil.test/studio"), "");
    assert.equal(safeStudioReturn("//evil.test"), "");
    assert.equal(safeStudioReturn("/projects/x"), "");
  });

  test("client stage names the action waiting on the client", () => {
    const stage = clientStage({ status: "quote_issued" }, { pendingQuote: { id: "q1" } });
    assert.equal(stage.stage.key, "quote");
    assert.equal(stage.waitingOn, "you");
    assert.equal(stage.actions[0].tab, "approvals");
    assert.equal(clientStage({ status: "scope_review" }).waitingOn, "studio");
  });
});

/* ---------------- commands ---------------- */

describe("runCommand", () => {
  test("a repeated command id replays instead of repeating the operation", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    const args = { actor: studio, command: "review_inquiry", project, input: { outcome: "Good fit", next_action: "Price", next_action_due: tomorrow }, command_id: "dup-command-1", expected_version: 0 };
    const first = await runCommand(sr, args);
    const second = await runCommand(sr, { ...args, project: await fresh(sr, project) });
    assert.equal(first.ok, true);
    assert.equal(second.replayed, true);
    assert.equal(db.ProjectEvent.length, 1);
    const after = await fresh(sr, project);
    assert.equal(after.status, "scope_review");
    assert.equal(after.state_version, 1);
    assert.equal(after.last_command_id, "dup-command-1");
  });

  test("a stale version is rejected without writing", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    await runCommand(sr, { actor: studio, command: "set_next_action", project, input: { next_action: "Call", next_action_due: tomorrow }, command_id: cmd(), expected_version: 0 });
    const stale = await runCommand(sr, { actor: studio, command: "set_next_action", project: await fresh(sr, project), input: { next_action: "Email", next_action_due: tomorrow }, command_id: cmd(), expected_version: 0 });
    assert.equal(stale.ok, false);
    assert.equal(stale.code, "stale");
    assert.equal((await fresh(sr, project)).next_action, "Call");
    assert.equal(db.ProjectEvent.length, 1);
  });

  test("an invalid transition is refused with a reason", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr);
    const res = await runCommand(sr, { actor: studio, command: "authorize_production", project, input: {}, command_id: cmd(), expected_version: 0 });
    assert.equal(res.ok, false);
    assert.equal(res.code, "invalid_state");
  });

  test("clients cannot run studio commands", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr);
    await assert.rejects(runCommand(sr, { actor: clientA, command: "review_inquiry", project, input: {}, command_id: cmd() }), /not available/);
  });

  test("full lifecycle: quote, payment, artwork, revision, production, completion", async () => {
    const { sr, db, emails } = fakeBase44();
    const project = await seedProject(sr);
    const { quote } = await toQuoteIssued(sr, project);
    assert.equal(quote.status, "sent");
    assert.equal(quote.subtotal, 1000);
    let p = await fresh(sr, project);
    assert.equal(p.status, "quote_issued");
    const approval = db.Approval.find((a) => a.kind === "quote");
    assert.equal(approval.status, "pending");
    assert.equal(quote.approval_id, approval.id);
    assert.equal(emails.at(-1).to, "client-a@example.test");
    assert.match(emails.at(-1).body, /\/projects\/ORA-2026-\d+\?tab=approvals/);
    assert.equal(emails.at(-1).body.includes("/projects/claim"), false, "a confirmed client gets a direct link");

    // The client approves; a second tap with the same id changes nothing.
    const respond = { actor: clientA, command: "respond_quote", project: p, input: { quote_id: quote.id, response: "approved" }, command_id: "client-approve-1" };
    assert.equal((await runCommand(sr, respond)).ok, true);
    assert.equal((await runCommand(sr, { ...respond, project: await fresh(sr, project) })).replayed, true);
    p = await fresh(sr, project);
    assert.equal(p.status, "quote_accepted");
    assert.equal(db.Approval.find((a) => a.id === approval.id).status, "approved");
    assert.equal(emails.filter((e) => e.to === "studio@example.test").length, 1);

    // Production cannot be authorized yet.
    assert.equal(startsFrom("authorize_production", p.status), false);

    const deposit = await runCommand(sr, { actor: studio, command: "record_payment", project: p, input: { amount: 500, method: "bank_transfer", reference: "TRF-1001", note: "50% deposit" }, command_id: cmd(), expected_version: p.state_version });
    assert.equal(deposit.ok, true, deposit.message);
    p = await fresh(sr, project);
    assert.equal(p.status, "payment_satisfied");
    assert.equal(p.payment_status, "deposit_paid");
    assert.equal(p.balance_due, 500);
    await runCommand(sr, { actor: studio, command: "start_creative", project: p, input: { next_action: "Draft concepts", next_action_due: tomorrow }, command_id: cmd(), expected_version: p.state_version });
    p = await fresh(sr, project);
    const proof = await sr.entities.ProjectFile.create({ project_id: p.id, file_uri: "proof-1", file_name: "proof-1.pdf", kind: "proof", uploaded_by_role: "studio", visible_to_client: false });
    await runCommand(sr, { actor: studio, command: "request_artwork_approval", project: p, input: { file_ids: [proof.id], note: "First concept" }, command_id: cmd(), expected_version: p.state_version });
    p = await fresh(sr, project);
    assert.equal(p.status, "client_approval");
    assert.equal(db.ProjectFile.find((f) => f.id === proof.id).visible_to_client, true);
    const artwork = db.Approval.find((a) => a.kind === "artwork");

    // Two included rounds, then a third needs acceptance.
    let pending = artwork;
    for (const round of [1, 2]) {
      const res = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: p, input: { approval_id: pending.id, decision: "changes_requested", note: `Change ${round}` }, command_id: cmd() });
      assert.equal(res.ok, true, res.message);
      p = await fresh(sr, project);
      assert.equal(p.status, "creative_development");
      const file = await sr.entities.ProjectFile.create({ project_id: p.id, file_uri: `proof-r${round}`, file_name: `r${round}.pdf`, kind: "proof", uploaded_by_role: "studio" });
      await runCommand(sr, { actor: studio, command: "request_artwork_approval", project: p, input: { file_ids: [file.id] }, command_id: cmd(), expected_version: p.state_version });
      p = await fresh(sr, project);
      pending = db.Approval.find((a) => a.kind === "revision" && a.status === "pending");
      assert.ok(pending, `revision ${round} pending`);
      assert.equal(db.RevisionRound.find((r) => r.number === round).status, "delivered");
    }
    const refused = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: p, input: { approval_id: pending.id, decision: "changes_requested", note: "One more" }, command_id: cmd() });
    assert.equal(refused.code, "extra_round_acceptance_required");
    const extra = await runCommand(sr, { actor: clientA, command: "respond_artwork", project: p, input: { approval_id: pending.id, decision: "changes_requested", note: "One more", accept_extra: true }, command_id: cmd() });
    assert.equal(extra.ok, true);
    const round3 = db.RevisionRound.find((r) => r.number === 3);
    assert.equal(round3.included, false);
    const extraApproval = db.Approval.find((a) => a.kind === "extra_revision");
    assert.equal(round3.extra_approval_id, extraApproval.id);
    assert.equal(extraApproval.status, "approved");

    p = await fresh(sr, project);
    const final = await sr.entities.ProjectFile.create({ project_id: p.id, file_uri: "proof-final", file_name: "final.pdf", kind: "proof", uploaded_by_role: "studio" });
    await runCommand(sr, { actor: studio, command: "request_artwork_approval", project: p, input: { file_ids: [final.id] }, command_id: cmd(), expected_version: p.state_version });
    p = await fresh(sr, project);
    pending = db.Approval.find((a) => a.kind === "revision" && a.status === "pending");
    await runCommand(sr, { actor: clientA, command: "respond_artwork", project: p, input: { approval_id: pending.id, decision: "approved" }, command_id: cmd() });
    p = await fresh(sr, project);
    assert.equal(p.status, "client_approval", "approval alone does not authorize production");
    assert.equal(db.RevisionRound.find((r) => r.number === 3).status, "accepted");

    const auth = await runCommand(sr, { actor: studio, command: "authorize_production", project: p, input: {}, command_id: cmd(), expected_version: p.state_version });
    assert.equal(auth.ok, true, auth.message);
    assert.ok(db.Approval.find((a) => a.kind === "production" && a.decider === "studio"));
    for (const expected of ["production", "quality_inspection"]) {
      p = await fresh(sr, project);
      const res = await runCommand(sr, { actor: studio, command: "advance_production", project: p, input: { to: expected }, command_id: cmd(), expected_version: p.state_version });
      assert.equal(res.ok, true, res.message);
      assert.equal((await fresh(sr, project)).status, expected);
    }
    // Release needs a passed inspection, a delivery method and the balance.
    const step = async (command, input, actor = studio) => {
      const current = await fresh(sr, project);
      return runCommand(sr, { actor, command, project: current, input, command_id: cmd(), expected_version: current.state_version });
    };
    assert.equal((await step("advance_production", { to: "delivery" })).code, "not_ready");
    const checklist = [{ key: "count", label: "Count", ok: true }, { key: "decoration", label: "Decoration", ok: true }];
    assert.equal((await step("record_qc", { result: "passed", checklist: [...checklist, { key: "x", label: "Stitching", ok: false }] })).code, "invalid_input");
    assert.equal((await step("record_qc", { result: "passed", checklist })).ok, true);
    assert.equal((await fresh(sr, project)).qc_status, "passed");
    assert.equal((await step("set_schedule", { fulfilment_method: "pickup" })).ok, true);
    assert.equal((await step("advance_production", { to: "delivery" })).code, "payment_required");
    assert.equal((await step("record_payment", { amount: 500, method: "bank_transfer", reference: "TRF-1002" })).ok, true);
    assert.equal((await fresh(sr, project)).payment_status, "paid_in_full");
    assert.equal((await step("advance_production", { to: "delivery" })).ok, true);
    assert.equal((await step("advance_production", { to: "completed" })).code, "not_ready");
    assert.equal((await step("schedule_pickup", { pickup_start: "2026-12-12T16:00:00.000Z", pickup_location: "Studio" })).ok, true);
    const received = await step("confirm_receipt", { note: "All 40 collected" }, clientA);
    assert.equal(received.ok, true, received.message);
    assert.equal((await fresh(sr, project)).status, "completed");
    const types = db.ProjectEvent.map((e) => e.type);
    for (const type of ["review_completed", "quote_sent", "quote_approved", "payment_recorded", "artwork_sent", "revision_requested", "revision_delivered", "revision_accepted", "production_authorized", "production_advanced", "qc_passed", "payment_recorded", "pickup_scheduled", "receipt_confirmed"]) {
      assert.ok(types.includes(type), `event ${type}`);
    }
    assert.ok(db.ProjectEvent.every((e) => e.occurred_at && e.actor_role && e.command_id));
  });

  test("a failed email leaves the business change in place and retries without repeating it", async () => {
    const { sr, db, emails, setEmailFails } = fakeBase44({ emailFails: true });
    const project = await seedProject(sr);
    await toQuoteIssued(sr, project);
    assert.equal((await fresh(sr, project)).status, "quote_issued");
    const delivery = db.NotificationDelivery.find((d) => d.kind === "quote_sent");
    assert.equal(delivery.status, "failed");
    assert.equal(delivery.attempts, 1);
    setEmailFails(false);
    const versionBefore = (await fresh(sr, project)).state_version;
    const eventsBefore = db.ProjectEvent.length;
    const retried = await retryDelivery(sr, { id: delivery.id, attempts: 1 });
    assert.equal(retried.ok, true);
    assert.equal(emails.length, 1);
    // A second tap carrying the old attempt count does not send again.
    const again = await retryDelivery(sr, { id: delivery.id, attempts: 1 });
    assert.equal(again.already, true);
    assert.equal(emails.length, 1);
    assert.equal((await fresh(sr, project)).state_version, versionBefore);
    assert.equal(db.ProjectEvent.length, eventsBefore);
    assert.equal(db.Quote.filter((q) => q.status === "sent").length, 1);
  });

  test("a command that stopped after its event is finished on retry or on next load", async () => {
    const { sr, db, failures } = fakeBase44();
    const project = await seedProject(sr);
    let fail = true;
    failures["Project.update"] = () => fail;
    const args = { actor: studio, command: "review_inquiry", project, input: { outcome: "Fine", next_action: "Price", next_action_due: tomorrow }, command_id: "half-done-1", expected_version: 0 };
    await assert.rejects(runCommand(sr, args));
    assert.equal(db.ProjectEvent.length, 1);
    assert.equal((await fresh(sr, project)).status, "inquiry_received");
    fail = false;
    const healed = await reconcileProject(sr, await fresh(sr, project), db.ProjectEvent);
    assert.equal(healed.status, "scope_review");
    assert.equal(healed.state_version, 1);
    const replay = await runCommand(sr, { ...args, project: healed });
    assert.equal(replay.replayed, true);
    assert.equal((await fresh(sr, project)).state_version, 1, "not applied twice");
  });

  test("creates inside a command are not duplicated by a retry", async () => {
    const { sr, db, failures } = fakeBase44();
    const project = await seedProject(sr);
    await toQuoteIssued(sr, project);
    const p = await fresh(sr, project);
    const quote = db.Quote[0];
    let calls = 0;
    failures["Quote.update"] = () => ++calls === 1; // the first quote update fails, after the approval exists
    const args = { actor: clientA, command: "respond_quote", project: p, input: { quote_id: quote.id, response: "changes_requested", note: "Fewer polos" }, command_id: "retry-create-1" };
    await assert.rejects(runCommand(sr, args));
    const res = await runCommand(sr, { ...args, project: await fresh(sr, project) });
    assert.equal(res.replayed, true);
    assert.equal(db.Quote[0].status, "changes_requested");
    assert.equal((await fresh(sr, project)).status, "scope_review");
    assert.equal(db.ProjectEvent.filter((e) => e.command_id === "retry-create-1").length, 1);
  });

  test("client change requests land in the follow-up queue; holds in blocked", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    await toQuoteIssued(sr, project);
    let p = await fresh(sr, project);
    let workload = await computeWorkload(sr, { now: Date.parse("2026-12-09T16:00:00Z") });
    assert.equal(workload.counts.quotes_out, 1);
    assert.equal(workload.counts.approvals, 1);
    await runCommand(sr, { actor: clientA, command: "respond_quote", project: p, input: { quote_id: db.Quote[0].id, response: "changes_requested", note: "Cheaper" }, command_id: cmd(), now: Date.parse("2026-12-09T16:00:00Z") });
    workload = await computeWorkload(sr, { now: Date.parse("2026-12-09T18:00:00Z") });
    assert.equal(workload.counts.quotes_out, 0);
    assert.equal(workload.counts.approvals, 0);
    assert.equal(workload.queues.follow_up[0].project_code, project.project_code);
    p = await fresh(sr, project);
    await runCommand(sr, { actor: studio, command: "hold_project", project: p, input: { reason: "Awaiting logo", resolution: "Client sends vector logo", next_action_due: tomorrow }, command_id: cmd(), expected_version: p.state_version });
    workload = await computeWorkload(sr);
    assert.equal(workload.queues.blocked[0].reason, "Awaiting logo");
    assert.equal(workload.queues.blocked[0].resolution, "Client sends vector logo");
    p = await fresh(sr, project);
    await runCommand(sr, { actor: studio, command: "resume_project", project: p, input: { note: "Logo received", next_action: "Re-quote", next_action_due: tomorrow }, command_id: cmd(), expected_version: p.state_version });
    assert.equal((await fresh(sr, project)).status, "scope_review");
  });

  test("the client view carries no internal notes, costs, drafts or staff-only notes", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr);
    await toQuoteIssued(sr, project);
    await sr.entities.Quote.create({ project_id: project.id, version: 2, status: "draft", total: 5, internal_cost: 1, internal_notes: "secret draft" });
    await sr.entities.StudioBoardNote.create({ project_id: project.id, title: "Staff only", visibility: "internal", body: "margin" });
    await sr.entities.StudioBoardNote.create({ project_id: project.id, title: "Concept A", visibility: "client" });
    await sr.entities.ProjectFile.create({ project_id: project.id, file_uri: "internal-spec", file_name: "supplier-spec.pdf", uploaded_by_role: "studio", visible_to_client: false });
    await sr.entities.ProjectFile.create({ project_id: project.id, file_uri: "client-logo", file_name: "logo.png", uploaded_by_role: "client" });
    const p = await fresh(sr, project);
    await runCommand(sr, { actor: studio, command: "post_update", project: p, input: { message: "Internal: chase supplier", visible_to_client: false }, command_id: cmd() });
    const view = await clientProjectView(sr, await fresh(sr, project));
    const json = JSON.stringify(view);
    for (const secret of ["Supplier margin", "internal_cost", "internal_notes", "secret draft", "Use supplier B", "Staff only", "supplier-spec", "chase supplier", "journal", "admin@example.test"]) {
      assert.equal(json.includes(secret), false, `leaked: ${secret}`);
    }
    assert.equal(view.quotes.length, 1);
    assert.deepEqual(view.board.map((n) => n.title), ["Concept A"]);
    assert.deepEqual(view.files.map((f) => f.file_name), ["logo.png"]);
    assert.equal(view.stage.actions[0].key, "quote");
  });
});

describe("email layout", () => {
  test("escapes every dynamic value", () => {
    const html = renderEmail({ heading: "<script>x</script>", intro: "a & b", rows: [["Name", '"quoted"']], body: "<img src=x>", href: "https://oracollectivestudios.com/projects/X", cta: { label: "Open" } });
    assert.equal(html.includes("<script>"), false);
    assert.equal(html.includes("<img"), false);
    assert.match(html, /&lt;script&gt;/);
    assert.match(html, /href="https:\/\/oracollectivestudios.com\/projects\/X"/);
  });
});

/* ---------------- corrective phase: privacy, ownership, money ---------------- */

describe("ownership and privacy", () => {
  test("assigning the same person twice keeps one assignment (regression)", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    const first = await ensureAssignment(sr, project, { email: "Maker@Example.test", by: "admin@example.test" });
    const second = await ensureAssignment(sr, project, { email: "maker@example.test" });
    assert.equal(first.existing, false);
    assert.equal(second.existing, true);
    assert.equal(second.assignment.id, first.assignment.id);
    assert.equal(db.ProjectAssignment.length, 1);
  });

  test("an unconfirmed client gets a claim link, cannot act, and only the addressed account can claim", async () => {
    const { sr, db, emails } = fakeBase44();
    const project = await seedProject(sr, { client_link_status: "pending" });
    const { quote } = await toQuoteIssued(sr, project);
    const body = emails.at(-1).body;
    const token = body.match(/projects\/claim\?t=([a-f0-9]{64})/)?.[1];
    assert.ok(token, "claim link in the email");
    assert.equal(db.ProjectClaim.length, 1);
    assert.notEqual(db.ProjectClaim[0].token_hash, token, "only the hash is stored");

    const respond = (command_id) => runCommand(sr, { actor: clientA, command: "respond_quote", project: db.Project.find((p) => p.id === project.id), input: { quote_id: quote.id, response: "approved" }, command_id });
    await assert.rejects(respond(cmd()), /not found/i);

    const intruder = await redeemClaim(sr, { token, user: { email: "someone-else@example.test" } });
    assert.equal(intruder.code, "wrong_account");
    assert.equal(intruder.sent_to.includes("client-a@example.test"), false, "the address is masked");
    assert.equal((await fresh(sr, project)).client_link_status, "pending");

    assert.equal((await redeemClaim(sr, { token: "f".repeat(64), user: clientA })).code, "invalid");
    const claimed = await redeemClaim(sr, { token, user: clientA });
    assert.equal(claimed.ok, true);
    assert.equal((await fresh(sr, project)).client_link_status, "confirmed");
    assert.equal((await redeemClaim(sr, { token, user: clientA })).already, true);
    assert.equal((await respond(cmd())).ok, true);
  });

  test("an expired claim link is refused", async () => {
    const { sr, emails } = fakeBase44();
    const project = await seedProject(sr, { client_link_status: "pending" });
    await toQuoteIssued(sr, project);
    const token = emails.at(-1).body.match(/claim\?t=([a-f0-9]{64})/)[1];
    const res = await redeemClaim(sr, { token, user: clientA, now: Date.now() + 31 * 86400000 });
    assert.equal(res.code, "expired");
  });

  test("legacy notes matched only by a typed project code never reach the client", async () => {
    const { sr } = fakeBase44();
    const project = await seedProject(sr);
    await sr.entities.StudioBoardNote.create({ project_code: project.project_code, title: "Typed code note", visibility: "client" });
    await sr.entities.StudioBoardNote.create({ project_id: project.id, title: "Removed", visibility: "client", removed_at: "2026-12-09T10:00:00Z" });
    await sr.entities.StudioBoardNote.create({ project_id: project.id, title: "Shared concept", visibility: "client" });
    const view = await clientProjectView(sr, await fresh(sr, project));
    assert.deepEqual(view.board.map((n) => n.title), ["Shared concept"]);
  });
});

describe("payments and release", () => {
  const lhaQuote = { status: "accepted", line_items: [{ description: "Women's quarter-zip, embroidered", quantity: 11, pricing: "fixed", line_total: 350 }] };

  test("a fixed package total is exact and the deposit is half", () => {
    const totals = quoteTotals(lhaQuote);
    assert.equal(totals.subtotal, 350);
    assert.equal(totals.total, 350);
    assert.equal(totals.discount ?? 0, 0);
    assert.equal(totals.deposit_amount, 175);
  });

  test("ledger states: deposit due, deposit paid, paid in full", () => {
    const quote = { ...lhaQuote, ...quoteTotals(lhaQuote) };
    const pay = (amount, reference) => ({ kind: "payment", status: "recorded", amount, reference });
    let f = financeSummary({ status: "quote_accepted" }, { acceptedQuote: quote, payments: [] });
    assert.equal(f.status, "deposit_due");
    assert.equal(f.production_allowed, false);
    f = financeSummary({ status: "quote_accepted" }, { acceptedQuote: quote, payments: [pay(175, "a")] });
    assert.equal(f.status, "deposit_paid");
    assert.equal(f.balance_due, 175);
    assert.equal(f.production_allowed, true);
    assert.equal(f.release_allowed, false);
    f = financeSummary({ status: "delivery" }, { acceptedQuote: quote, payments: [pay(175, "a"), pay(175, "b"), { ...pay(175, "c"), status: "voided" }] });
    assert.equal(f.status, "paid_in_full");
    assert.equal(f.release_allowed, true);
    assert.equal(f.balance_due, 0);
  });

  test("net terms release without payment and need a due date; profitability stays internal", () => {
    const quote = { ...lhaQuote, ...quoteTotals({ ...lhaQuote, payment_terms: "net30" }), payment_terms: "net30" };
    const f = financeSummary({ status: "delivery", payment_terms: "net30", delivered_at: "2026-12-01T00:00:00Z" }, { acceptedQuote: quote, payments: [], now: Date.parse("2027-01-05T00:00:00Z") });
    assert.equal(f.release_allowed, true);
    assert.equal(f.invoice_due_date, "2026-12-31");
    assert.equal(f.overdue, true);
    const profit = profitability({ acceptedQuote: quote, costs: [{ category: "garments", amount: 154, status: "active" }, { category: "decoration", amount: 60, status: "active" }], supplierOrders: [] });
    assert.equal(profit.revenue, 350);
    assert.equal(profit.gross_profit, 136);
    assert.equal(profit.gross_margin, 38.9);
    assert.equal(profit.below_target, false);
  });

  test("a repeated payment reference needs confirmation and refunds can't exceed receipts", async () => {
    const { sr, db } = fakeBase44();
    const project = await seedProject(sr);
    await toQuoteIssued(sr, project);
    let p = await fresh(sr, project);
    await runCommand(sr, { actor: clientA, command: "respond_quote", project: p, input: { quote_id: db.Quote[0].id, response: "approved" }, command_id: cmd() });
    const step = async (command, input) => {
      const current = await fresh(sr, project);
      return runCommand(sr, { actor: studio, command, project: current, input, command_id: cmd(), expected_version: current.state_version });
    };
    assert.equal((await step("record_payment", { amount: 200, method: "check", reference: "CHK-77" })).ok, true);
    assert.equal((await fresh(sr, project)).status, "quote_accepted", "below the deposit");
    assert.equal((await step("record_payment", { amount: 200, method: "check", reference: "chk-77 " })).code, "possible_duplicate");
    assert.equal(db.ProjectPayment.length, 1);
    assert.equal((await step("record_payment", { amount: 300, method: "check", reference: "CHK-78" })).ok, true);
    p = await fresh(sr, project);
    assert.equal(p.status, "payment_satisfied");
    assert.equal(p.paid_total, 500);
    assert.equal((await step("record_refund", { amount: 600, method: "check", reference: "R1", reason: "x" })).code, "invalid_input");
    // authorize_production starts from client approval: artwork still comes first.
    assert.equal((await step("authorize_production", {})).code, "invalid_state");
  });
});
