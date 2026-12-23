// Unit tests for the intake rules and the landing submission handler.
//   node --import ./tests/unit/alias-loader.mjs --test tests/unit/
// The handler runs against an in-memory stand-in for the Base44 service-role client.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  applyChange,
  checkUploadCandidate,
  intakeSubmissionSchema,
  parseContact,
  validateChapter,
} from "../../src/features/intake/schema.js";
import {
  DEVELOPMENT_GOALS,
  GARMENTS,
  PROCESS_STAGES,
  PROCESS_STAGE_LABEL,
  QUANTITY_BANDS,
} from "../../src/features/intake/content.js";
import { suggestedServices } from "../../src/features/intake/services.js";
import { isOwner, redeemClaim } from "../../src/lib/workflow.server.js";
import { processLandingIntake } from "../../src/lib/intake.server.js";

/* ---------------- stand-ins ---------------- */

function fakeBase44({ settings = {}, emailFails = false, existingFiles = [], existingProjects = [] } = {}) {
  const db = {
    Project: [...existingProjects],
    ProjectFile: [...existingFiles],
    ProjectLineItem: [],
    ProjectActivity: [],
    StudioTask: [],
    AutomationLog: [],
    ProjectClaim: [],
    ProjectEvent: [],
    StudioSetting: [{ studio_email: "studio@example.test", response_hours: 24, ...settings }],
  };
  const emails = [];
  let id = 0;
  const matches = (row, query) => Object.entries(query).every(([k, v]) => row[k] === v);
  const entity = (name) => ({
    get: async (id) => db[name].find((row) => row.id === id),
    list: async () => db[name],
    filter: async (query) => db[name].filter((row) => matches(row, query)),
    count: async () => db[name].length,
    create: async (record) => {
      const row = { id: `${name}-${++id}`, ...record };
      db[name].push(row);
      return row;
    },
    bulkCreate: async (records) => records.map((r) => (db[name].push({ id: `${name}-${++id}`, ...r }), r)),
    update: async (rowId, patch) => Object.assign(db[name].find((r) => r.id === rowId), patch),
  });
  return {
    db,
    emails,
    sr: {
      entities: new Proxy({}, { get: (_, name) => entity(name) }),
      integrations: {
        Core: {
          SendEmail: async (payload) => {
            emails.push(payload);
            if (emailFails) return { success: false, message: "Mailbox unavailable" };
            return { success: true };
          },
          CreateFileSignedUrl: async ({ file_uri }) => ({ signed_url: `https://storage.test/${file_uri}` }),
        },
      },
    },
  };
}

const bytes = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  pdf: [...Buffer.from("%PDF-1.7")],
};

function fakeStorage(files, { down = false } = {}) {
  return async (url) => {
    if (down) throw new Error("connect ETIMEDOUT");
    const head = files[url.replace("https://storage.test/", "")] ?? [];
    return new Response(new Uint8Array(head), {
      status: 206,
      headers: { "content-range": `bytes 0-15/${head.size ?? 2048}` },
    });
  };
}

const submission = (overrides = {}) =>
  intakeSubmissionSchema.parse({
    idempotency_key: "key-12345678",
    project_type: "uniforms",
    audience: "organization",
    organization_name: "Riverside Youth League",
    garments: ["T-shirts", "Hoodies"],
    quantity_exact: 60,
    services: ["screen_printing"],
    process_stage: "artwork_ready",
    deadline_kind: "flexible",
    fulfilment_method: "shipping",
    decoration_methods: ["printing"],
    details: "Navy and cream.",
    files: [],
    name: "Jordan Ellis",
    email: "Jordan@Example.com",
    preferred_contact: "email",
    intake_seconds: 74,
    ...overrides,
  });

const logoFile = { file_uri: "private/a1/logo.png", file_name: "logo.png", file_type: "image/png", size: 2048 };

/* ---------------- shared rules ---------------- */

describe("contact parsing", () => {
  test("recognises email and normalises case", () => {
    assert.deepEqual(parseContact(" Jordan@Example.com "), { kind: "email", value: "jordan@example.com" });
  });
  test("recognises phone numbers in common formats", () => {
    assert.deepEqual(parseContact("+1 (704) 555-0199"), { kind: "phone", value: "+17045550199" });
    assert.deepEqual(parseContact("704.555.0199"), { kind: "phone", value: "7045550199" });
  });
  test("rejects partial or nonsense input", () => {
    for (const value of ["", "jordan@", "555", "call me", "1234567890123456"]) assert.equal(parseContact(value).kind, "");
  });
});

describe("chapter validation", () => {
  const blank = {
    project_type: "",
    audience: "",
    organization_name: "",
    garments: [],
    garment_note: "",
    quantity_band: "",
    quantity_exact: "",
    quantity_undecided: false,
    sample_first: false,
    low_volume_reason: "",
    design_count: "",
    services: [],
    process_stage: "",
    development_goal: "",
    development_evaluate: [],
    development_future_quantity: "",
    reorder_reference: "",
    reorder_prior_email: "",
    reorder_changes: [],
    deadline_kind: "",
    deadline_is_event: false,
    requested_date: "",
    fulfilment_method: "",
    details: "",
    files: [],
    name: "",
    email: "",
    phone: "",
    preferred_contact: "email",
  };

  test("chapter I opens on the avenue, then asks only what the chosen project type needs", () => {
    assert.deepEqual(Object.keys(validateChapter(0, blank)), ["avenue"]);
    assert.deepEqual(Object.keys(validateChapter(0, { ...blank, avenue: "branded" })), ["project_type"]);
  });

  test("an organization's name is asked where it belongs; an individual never needs one", () => {
    const asked = { ...blank, project_type: "merchandise", garments: ["Polos"], quantity_exact: "60" };
    assert.deepEqual(Object.keys(validateChapter(0, { ...asked, audience: "organization" })).sort(), ["organization_name"]);
    assert.deepEqual(validateChapter(0, { ...asked, audience: "organization", organization_name: "LHA" }), {});
    assert.deepEqual(validateChapter(0, { ...asked, audience: "personal" }), {});
    // Uniforms already imply an organization, so the name is captured in chapter III instead.
    const implied = { ...blank, project_type: "uniforms", garments: ["Polos"], quantity_exact: "60" };
    assert.deepEqual(validateChapter(0, implied), {});
    assert.deepEqual(Object.keys(validateChapter(2, { ...implied, name: "Jo", email: "jo@example.com" })), ["organization_name"]);
  });

  test("an exact count must be a whole number; a band or Still determining are both fine", () => {
    const base = { ...blank, project_type: "uniforms", audience: "organization", organization_name: "LHA", garments: ["Polos"] };
    assert.deepEqual(validateChapter(0, { ...base, quantity_exact: "60" }), {});
    assert.deepEqual(validateChapter(0, { ...base, quantity_band: "50-99" }), {});
    for (const bad of ["0", "2.5", "lots", ""]) assert.ok(validateChapter(0, { ...base, quantity_exact: bad }).quantity_band, bad);
    assert.deepEqual(validateChapter(0, { ...base, quantity_undecided: true }), {});
  });

  test("a below-guideline answer asks why, and an 11-piece org order must answer", () => {
    const base = {
      ...blank,
      project_type: "uniforms",
      audience: "organization",
      organization_name: "LHA",
      garments: ["Polos"],
      quantity_exact: "11",
    };
    assert.ok(validateChapter(0, base).low_volume_reason);
    assert.equal(validateChapter(0, { ...base, low_volume_reason: "small_org_order" }).low_volume_reason, undefined);
  });

  test("sample development keeps its garment question and asks no production quantity", () => {
    assert.deepEqual(Object.keys(validateChapter(0, { ...blank, project_type: "sample_development" })).sort(), [
      "audience",
      "garments",
    ]);
    assert.deepEqual(validateChapter(0, { ...blank, project_type: "sample_development", audience: "brand", garments: ["Hoodies"] }), {});
  });

  test("design-only work asks for neither garments nor a quantity", () => {
    assert.deepEqual(
      validateChapter(0, { ...blank, project_type: "merchandise", audience: "brand", development_goal: "artwork_mockups" }),
      {},
    );
  });

  test("a reorder needs its previous-order detail and a quantity", () => {
    assert.deepEqual(Object.keys(validateChapter(0, { ...blank, project_type: "reorder" })).sort(), [
      "quantity_band",
      "reorder_changes",
    ]);
    assert.deepEqual(
      validateChapter(0, { ...blank, project_type: "reorder", quantity_band: "12-23", reorder_changes: ["same"] }),
      {},
    );
  });

  test("chapter II asks the stage, services and timing; delivery is never asked at intake", () => {
    const base = {
      ...blank,
      project_type: "uniforms",
      audience: "organization",
      organization_name: "LHA",
      garments: ["Polos"],
      quantity_exact: "60",
    };
    assert.deepEqual(Object.keys(validateChapter(1, base)).sort(), ["deadline_kind", "process_stage", "services"]);
    const ok = { ...base, process_stage: "artwork_ready", services: ["embroidery"], deadline_kind: "flexible" };
    assert.deepEqual(validateChapter(1, ok), {});
    assert.ok(validateChapter(1, { ...ok, deadline_kind: "fixed_date", requested_date: "2026-02-30" }).requested_date);
    assert.ok(validateChapter(1, { ...ok, deadline_kind: "fixed_date", requested_date: "2020-01-01" }).requested_date);
    assert.deepEqual(validateChapter(1, { ...ok, deadline_kind: "fixed_date", requested_date: "2099-06-01" }), {});
  });

  test("“Just an idea.” needs a description or a reference, never both", () => {
    const base = {
      ...blank,
      project_type: "uniforms",
      audience: "organization",
      organization_name: "LHA",
      garments: ["Polos"],
      quantity_exact: "60",
      services: ["embroidery"],
      deadline_kind: "flexible",
      process_stage: "idea",
    };
    assert.ok(validateChapter(1, base).details);
    assert.ok(validateChapter(1, { ...base, details: "a hoodie" }).details);
    assert.deepEqual(validateChapter(1, { ...base, details: "A cream hoodie for our youth group, with a chest mark." }), {});
    // One uploaded reference carries the idea on its own.
    assert.deepEqual(
      validateChapter(1, { ...base, files: [{ file_uri: "private/ref-1.png", file_name: "ref.png", file_type: "image/png", size: 2048 }] }),
      {},
    );
    // Every other stage still submits without writing anything.
    assert.deepEqual(validateChapter(1, { ...base, process_stage: "artwork_ready" }), {});
  });

  test("services are pre-selected for the project type, editable, and withdrawn when the type changes", () => {
    const started = applyChange({ ...blank }, { project_type: "uniforms" });
    assert.deepEqual(started.services, suggestedServices({ project_type: "uniforms" }));
    assert.deepEqual(started.services_auto, started.services);

    // The client keeps one suggestion and adds one of their own.
    const edited = { ...started, services: ["embroidery", "production_management"] };
    const moved = applyChange(edited, { project_type: "brand_development" });
    // The withdrawn suggestion leaves with the old type; the client's own choice stays.
    assert.deepEqual(moved.services, ["production_management", ...suggestedServices({ project_type: "brand_development" })]);
    assert.deepEqual(moved.services_auto, suggestedServices({ project_type: "brand_development" }));

    // A type that asks for no services carries none.
    const guidance = applyChange(edited, { project_type: "guidance" });
    assert.deepEqual(guidance.services, []);
    assert.deepEqual(guidance.services_auto, []);
  });

  test("“I need help deciding” is no longer offered, and a draft that chose it still submits", () => {
    assert.equal(PROCESS_STAGES.some((stage) => stage.value === "need_help"), false);
    assert.equal(PROCESS_STAGE_LABEL.need_help, "I need help deciding.");
    assert.equal(submission({ process_stage: "need_help" }).process_stage, "need_help");
  });

  test("a submission with no delivery method recorded is accepted", () => {
    assert.equal(submission({ fulfilment_method: undefined }).fulfilment_method, "undecided");
  });

  test("chapter III requires a name and an email", () => {
    assert.deepEqual(Object.keys(validateChapter(2, blank)).sort(), ["email", "name"]);
    assert.deepEqual(validateChapter(2, { ...blank, name: "Jo", email: "jo@example.com" }), {});
    assert.ok(validateChapter(2, { ...blank, name: "Jo", email: "", phone: "704 555 0199" }).email);
    assert.ok(validateChapter(2, { ...blank, name: "Jo", email: "jo@example.com", phone: "nope" }).phone);
  });
});

describe("upload allowlist", () => {
  test("accepts artwork formats", () => {
    assert.equal(checkUploadCandidate({ name: "logo.png", type: "image/png", size: 10 }), "");
    assert.equal(checkUploadCandidate({ name: "mark.ai", type: "", size: 10 }), "");
    assert.equal(checkUploadCandidate({ name: "spec.pdf", type: "application/pdf", size: 10 }), "");
  });
  test("refuses SVG, executables, mismatched extensions, empty and oversized files", () => {
    assert.match(checkUploadCandidate({ name: "logo.svg", type: "image/svg+xml", size: 10 }), /supported/);
    assert.match(checkUploadCandidate({ name: "x.exe", type: "application/x-msdownload", size: 10 }), /supported/);
    assert.match(checkUploadCandidate({ name: "logo.exe", type: "image/png", size: 10 }), /supported/);
    assert.match(checkUploadCandidate({ name: "a.png", type: "image/png", size: 0 }), /empty/);
    assert.match(checkUploadCandidate({ name: "a.png", type: "image/png", size: 16 * 1024 * 1024 }), /15MB/);
  });
});

describe("submission schema", () => {
  test("accepts a complete submission and drops unknown fields such as budget", () => {
    const parsed = submission({ budget_range: "$10,000+" });
    assert.equal(parsed.budget_range, undefined);
  });
  test("a production request needs a quantity; an undecided quantity is accepted", () => {
    assert.equal(submission({ quantity_exact: 60 }).quantity_exact, 60);
    assert.equal(submission({ quantity_exact: null, quantity_undecided: true }).quantity_undecided, true);
    assert.throws(() => submission({ quantity_exact: null }));
    assert.throws(() => submission({ quantity_exact: 0 }));
    assert.throws(() => submission({ quantity_exact: 2.5 }));
  });
  test("sample development needs a garment but no production quantity", () => {
    assert.equal(
      submission({ project_type: "sample_development", garments: ["Hoodies"], quantity_exact: null }).project_type,
      "sample_development",
    );
    assert.throws(() => submission({ project_type: "sample_development", garments: [], quantity_exact: null }));
  });
  test("design-only work needs neither garments nor a quantity", () => {
    assert.equal(
      submission({ development_goal: "artwork_mockups", garments: [], quantity_exact: null }).development_goal,
      "artwork_mockups",
    );
  });
  test("a page loaded before this update (range quantity, old garment names, no new fields) is still accepted", () => {
    const legacy = intakeSubmissionSchema.parse({
      idempotency_key: "key-legacy-0001",
      project_type: "uniforms",
      garments: ["Hoodies & sweats", "Headwear"],
      quantity: "50–99",
      development_stage: "Artwork ready",
      involvement: "guided",
      name: "Jordan Ellis",
      contact: "jordan@example.com",
      intake_seconds: 40,
    });
    assert.deepEqual(legacy.decoration_methods, []);
    assert.equal(legacy.fulfilment_method, "undecided");
    assert.equal(legacy.order_type, undefined);
  });
  test("rejects unknown options, missing garments, bad contact and too many files", () => {
    assert.throws(() => submission({ project_type: "pricing" }));
    assert.throws(() => submission({ garments: [] }));
    assert.throws(() => submission({ email: "nope", contact: "" }));
    assert.throws(() => submission({ fulfilment_method: "drone" }));
    assert.throws(() => submission({ requested_date: "2026-13-01" }));
    assert.throws(() => submission({ decoration_methods: ["screenprint"] }));
    assert.throws(() => submission({ files: Array.from({ length: 7 }, (_, i) => ({ ...logoFile, file_uri: `u${i}` })) }));
  });
});

/* ---------------- server handler ---------------- */

describe("processLandingIntake", () => {
  test("email lead: creates the project, line items, file, activity and task, and sends both emails", async () => {
    const { sr, db, emails } = fakeBase44();
    const data = submission({ files: [logoFile] });
    const result = await processLandingIntake(sr, data, {
      origin: "https://ora.test",
      fetchImpl: fakeStorage({ [logoFile.file_uri]: bytes.png }),
    });

    assert.match(result.project_code, /^ORA-\d{4}-0001$/);
    assert.equal(result.contact_kind, "email");
    assert.equal(result.email_status, "sent");

    const [project] = db.Project;
    assert.equal(project.client_email, "jordan@example.com");
    assert.equal(project.client_phone, "");
    assert.equal(project.purpose, "uniforms");
    assert.equal(project.involvement, "guided");
    assert.equal(project.process_stage, "artwork_ready");
    assert.equal(project.budget_range, undefined);
    assert.equal(project.email_status, "sent");
    assert.equal(project.file_count, 1);
    assert.equal(project.order_type, "organization");
    assert.equal(project.organization_name, "Riverside Youth League");
    assert.equal(project.title, "Riverside Youth League — Uniforms & team apparel");
    assert.equal(project.quantity_exact, 60);
    assert.equal(project.quantity_range, "60 pieces");
    assert.deepEqual(project.decoration_methods, ["printing"]);
    assert.equal(project.fulfilment_method, "shipping");
    assert.match(project.client_summary, /For — Business or organization — Riverside Youth League/);
    assert.match(project.client_summary, /ORA to handle — Screen printing/);
    assert.equal(project.qualification, "ready_for_quote_review");
    assert.equal(project.status, "inquiry_received", "the recommendation never moves the production status");
    assert.equal(db.ProjectLineItem.length, 2);
    assert.equal(db.ProjectLineItem[0].quantity, "", "several garments: the split is settled at quoting");
    assert.equal(db.ProjectFile[0].file_uri, logoFile.file_uri);
    assert.equal(db.ProjectFile[0].review_status, "pending");
    assert.equal(db.ProjectActivity.length, 1);
    assert.equal(db.StudioTask[0].priority, "high");

    assert.deepEqual(emails.map((e) => [e.to, e.template_name]), [
      ["studio@example.test", "StudioInquiryAlert"],
      ["jordan@example.com", "InquiryConfirmation"],
    ]);
    assert.equal(emails[0].variables.studio_url, `https://ora.test/studio/projects/${result.project_code}`);
    assert.equal(db.AutomationLog.filter((l) => l.status === "failed").length, 0);
  });

  test("a single piece for an individual, picked up, with a requested date", async () => {
    const { sr, db, emails } = fakeBase44();
    await processLandingIntake(
      sr,
      submission({
        audience: "personal",
        organization_name: "",
        garments: ["Jackets"],
        quantity_exact: 1,
        services: ["embroidery"],
        fulfilment_method: "pickup",
        deadline_kind: "fixed_date",
        requested_date: "2027-03-15",
      }),
      { origin: "https://ora.test", fetchImpl: fakeStorage({}) },
    );
    const [project] = db.Project;
    assert.equal(project.title, "Jordan Ellis — Uniforms & team apparel");
    assert.equal(project.quantity_range, "1 piece");
    assert.equal(project.quantity_undecided, false);
    assert.equal(project.target_date, "2027-03-15");
    assert.equal(project.fulfilment_method, "pickup");
    assert.equal(db.ProjectLineItem[0].quantity, "1");
    assert.match(project.client_summary, /Timing — March 15, 2027 \(requested, not confirmed\)/);
    const alert = emails.find((e) => e.template_name === "StudioInquiryAlert");
    assert.equal(alert.variables.organization, "Individual client");
    assert.equal(alert.variables.quantity, "1 piece");
    assert.match(alert.variables.timeline, /March 15, 2027/);
    assert.match(emails.find((e) => e.template_name === "InquiryConfirmation").variables.timeline, /confirm the date/);
  });

  test("the LHA order: 11 embroidered women's quarter-zips for an organization", async () => {
    const { sr, db, emails } = fakeBase44();
    await processLandingIntake(
      sr,
      submission({
        audience: "organization",
        organization_name: "LHA",
        garments: ["Quarter-zips"],
        quantity_exact: 11,
        services: ["embroidery"],
        details: "Women's fit, left-chest logo.",
      }),
      { origin: "https://ora.test", fetchImpl: fakeStorage({}) },
    );
    assert.equal(db.Project[0].quantity_range, "11 pieces");
    assert.deepEqual(db.Project[0].garment_categories, ["Quarter-zips"]);
    assert.equal(db.ProjectLineItem[0].quantity, "11");
    assert.equal(emails.find((e) => e.template_name === "StudioInquiryAlert").variables.organization, "LHA");
    assert.equal(db.Project[0].qualification, "studio_exception_review");
    assert.match(db.Project[0].qualification_reason, /12-piece guideline/);
    assert.equal(db.Project[0].manual_review_required, true);
    assert.equal(db.Project[0].status, "inquiry_received", "an exception review never changes the status");
  });

  test("Not sure yet on quantity is stored as undecided, never as a number", async () => {
    const { sr, db } = fakeBase44();
    await processLandingIntake(sr, submission({ quantity_exact: null, quantity_undecided: true, garments: ["Not sure yet"] }), {
      fetchImpl: fakeStorage({}),
    });
    assert.equal(db.Project[0].quantity_undecided, true);
    assert.equal(db.Project[0].quantity_exact, undefined);
    assert.equal(db.Project[0].quantity_range, "Not sure yet");
  });

  test("a submission from a page loaded before the update keeps its range label", async () => {
    const { sr, db } = fakeBase44();
    const legacy = intakeSubmissionSchema.parse({
      idempotency_key: "key-legacy-0002",
      project_type: "merchandise",
      garments: ["Headwear"],
      quantity: "100–249",
      development_stage: "Just an idea",
      involvement: "ora_led",
      name: "Jordan Ellis",
      contact: "jordan@example.com",
      intake_seconds: 40,
    });
    await processLandingIntake(sr, legacy, { fetchImpl: fakeStorage({}) });
    assert.equal(db.Project[0].quantity_range, "100–249");
    assert.equal(db.Project[0].quantity_undecided, false);
    assert.equal(db.Project[0].order_type, undefined);
    assert.equal(db.Project[0].fulfilment_method, "undecided");
  });

  test("an anonymous lead stays unlinked and its confirmation carries a single-use claim link", async () => {
    const { sr, db, emails } = fakeBase44();
    const result = await processLandingIntake(sr, submission(), { origin: "https://ora.test", fetchImpl: fakeStorage({}) });
    assert.equal(db.Project[0].client_link_status, "pending");
    assert.equal(result.portal_ready, false);
    const url = emails.find((e) => e.template_name === "InquiryConfirmation").variables.portal_url;
    assert.match(url, new RegExp(`^https://ora\\.test/projects/claim\\?t=[a-f0-9]{64}&next=%2Fprojects%2F${result.project_code}$`));
    assert.equal(db.ProjectClaim.length, 1);
    assert.equal(db.ProjectClaim[0].email, "jordan@example.com");
    assert.equal(url.includes(db.ProjectClaim[0].token_hash), false, "the stored value is a hash, not the token");
  });

  test("signed in as the same address: linked at once, direct link; a different account: not linked", async () => {
    let { sr, db, emails } = fakeBase44();
    const linked = await processLandingIntake(sr, submission(), { origin: "https://ora.test", fetchImpl: fakeStorage({}), user: { email: "Jordan@Example.com" } });
    assert.equal(linked.portal_ready, true);
    assert.equal(db.Project[0].client_link_status, "confirmed");
    assert.equal(db.Project[0].client_confirmed_via, "signed_in_submission");
    assert.match(emails.at(-1).variables.portal_url, /^https:\/\/ora\.test\/projects\/ORA-\d{4}-\d{4}$/);
    ({ sr, db } = fakeBase44());
    await processLandingIntake(sr, submission(), { origin: "https://ora.test", fetchImpl: fakeStorage({}), user: { email: "someone-else@example.com" } });
    assert.equal(db.Project[0].client_link_status, "pending");
  });

  test("the same request from the same contact within minutes is one project, not two", async () => {
    const { sr, db, emails } = fakeBase44();
    const now = Date.parse("2026-12-09T15:00:00Z");
    const first = await processLandingIntake(sr, submission(), { fetchImpl: fakeStorage({}), now });
    const second = await processLandingIntake(sr, submission({ idempotency_key: "key-other-999" }), { fetchImpl: fakeStorage({}), now: now + 60_000 });
    assert.equal(second.duplicate, true);
    assert.equal(second.project_code, first.project_code);
    assert.equal(db.Project.length, 1);
    assert.equal(emails.length, 2, "no second round of emails");
    const later = await processLandingIntake(sr, submission({ idempotency_key: "key-later-999" }), { fetchImpl: fakeStorage({}), now: now + 11 * 60_000 });
    assert.equal(later.duplicate, false);
  });

  test("past the hourly ceiling the lead is saved and its emails are held, not sent", async () => {
    const { sr, db, emails } = fakeBase44();
    const result = await processLandingIntake(sr, submission(), { fetchImpl: fakeStorage({}), holdEmails: true });
    assert.match(result.project_code, /^ORA-/);
    assert.equal(db.Project.length, 1);
    assert.equal(emails.length, 0, "nothing handed to the email provider");
    assert.equal(result.email_status, "failed", "the confirmation screen says the studio will follow up");
    const held = db.AutomationLog.filter((l) => /emails were held/.test(l.message));
    assert.deepEqual(held.map((l) => l.event), ["studio_inquiry_alert_email", "inquiry_confirmation_email"]);
  });

  test("phone lead: stores the phone, alerts the studio, sends no client email", async () => {
    const { sr, db, emails } = fakeBase44();
    const result = await processLandingIntake(sr, submission({ email: "", contact: "+1 (704) 555-0199" }), { fetchImpl: fakeStorage({}) });
    assert.equal(result.contact_kind, "phone");
    assert.equal(result.email_status, "not_applicable");
    assert.equal(db.Project[0].client_email, "");
    assert.equal(db.Project[0].client_phone, "+17045550199");
    assert.equal(db.Project[0].preferred_contact, "Phone");
    assert.deepEqual(emails.map((e) => e.template_name), ["StudioInquiryAlert"]);
    assert.equal(emails[0].variables.phone, "+17045550199");
  });

  test("bots: honeypot and implausibly fast submissions are refused before anything is stored", async () => {
    const { sr, db } = fakeBase44();
    await assert.rejects(processLandingIntake(sr, { ...submission(), honeypot: "x" }), { status: 400 });
    await assert.rejects(processLandingIntake(sr, submission({ intake_seconds: 2 })), { status: 400 });
    assert.equal(db.Project.length, 0);
  });

  test("closed intake answers 423 with the studio's message", async () => {
    const { sr } = fakeBase44({ settings: { intake_open: false, intake_closed_message: "Back in January." } });
    await assert.rejects(processLandingIntake(sr, submission()), { status: 423, message: "Back in January." });
  });

  test("a retried submission returns the original project instead of a duplicate", async () => {
    const { sr, db } = fakeBase44({
      existingProjects: [{ id: "p1", project_code: "ORA-2026-0007", idempotency_key: "key-12345678", client_email: "a@b.co", email_status: "sent" }],
    });
    const result = await processLandingIntake(sr, submission());
    assert.equal(result.project_code, "ORA-2026-0007");
    assert.equal(result.duplicate, true);
    assert.equal(db.Project.length, 1);
  });

  test("a file whose bytes don't match its type is refused and nothing is stored", async () => {
    const { sr, db } = fakeBase44();
    await assert.rejects(
      processLandingIntake(sr, submission({ files: [logoFile] }), { fetchImpl: fakeStorage({ [logoFile.file_uri]: bytes.pdf }) }),
      { status: 400, message: /doesn't match its file type/ },
    );
    assert.equal(db.Project.length, 0);
  });

  test("a file reference already attached to another project can't be claimed", async () => {
    const { sr, db } = fakeBase44({ existingFiles: [{ id: "f1", project_id: "other", file_uri: logoFile.file_uri }] });
    await assert.rejects(processLandingIntake(sr, submission({ files: [logoFile] })), { status: 400, message: /already attached/ });
    assert.equal(db.Project.length, 0);
  });

  test("if storage can't be reached the file is still attached for review and the gap is logged", async () => {
    const { sr, db } = fakeBase44();
    await processLandingIntake(sr, submission({ files: [logoFile] }), { fetchImpl: fakeStorage({}, { down: true }) });
    assert.equal(db.ProjectFile.length, 1);
    assert.ok(db.AutomationLog.some((l) => l.event === "intake_file_check" && l.status === "failed"));
  });

  test("a failed confirmation email is recorded and reported, and the lead is still saved", async () => {
    const { sr, db } = fakeBase44({ emailFails: true });
    const result = await processLandingIntake(sr, submission(), { fetchImpl: fakeStorage({}) });
    assert.equal(result.email_status, "failed");
    assert.equal(db.Project[0].email_status, "failed");
    assert.ok(db.AutomationLog.some((l) => l.event === "inquiry_confirmation_email" && l.status === "failed"));
  });

  test("without a studio email configured, the missing alert is logged for follow-up", async () => {
    const { sr, db, emails } = fakeBase44({ settings: { studio_email: "" } });
    await processLandingIntake(sr, submission({ email: "", contact: "7045550199" }), { fetchImpl: fakeStorage({}) });
    assert.equal(emails.length, 0);
    assert.ok(db.AutomationLog.some((l) => l.event === "studio_inquiry_alert_email" && l.status === "failed"));
  });
});

/* ---------------- qualification at submission ---------------- */

describe("qualification is decided by the server, per pathway", () => {
  const run = async (overrides, settings = {}) => {
    const fake = fakeBase44({ settings });
    await processLandingIntake(fake.sr, submission(overrides), { fetchImpl: fakeStorage({}) });
    return fake;
  };

  test("standard production at volume is ready for quote review, with one confirmation", async () => {
    const { db, emails } = await run({ quantity_exact: 60 });
    assert.equal(db.Project[0].qualification, "ready_for_quote_review");
    assert.equal(db.Project[0].next_action, "Prepare the quotation");
    assert.equal(emails.filter((e) => e.template_name === "InquiryConfirmation").length, 1);
  });

  test("design-only work records no garments, no quantity and no line items", async () => {
    const { db } = await run({
      project_type: "merchandise",
      audience: "brand",
      development_goal: "artwork_mockups",
      services: ["graphic_design"],
      garments: [],
      quantity_exact: null,
    });
    const project = db.Project[0];
    assert.equal(project.qualification, "development_opportunity");
    assert.deepEqual(project.garment_categories, []);
    assert.equal(db.ProjectLineItem.length, 0);
    assert.equal(project.quantity_range, "Not applicable");
  });

  test("sample development keeps the garment and needs no production count", async () => {
    const { db } = await run({
      project_type: "sample_development",
      audience: "brand",
      garments: ["Hoodies"],
      quantity_exact: null,
      development_goal: "prototype",
    });
    const project = db.Project[0];
    assert.equal(project.qualification, "development_opportunity");
    assert.deepEqual(project.garment_categories, ["Hoodies"]);
    assert.equal(project.quantity_range, "Not applicable");
    assert.equal(db.ProjectLineItem[0].garment_category, "Hoodies");
  });

  test("a reorder is a reorder review, whatever its size", async () => {
    const { db } = await run({ project_type: "reorder", quantity_exact: 3, reorder_changes: ["same"], garments: [] });
    assert.equal(db.Project[0].qualification, "reorder_review");
    assert.equal(db.Project[0].status, "inquiry_received");
  });

  test("a five-piece personal hoodie with a sample is flagged, never quote-ready", async () => {
    const { db } = await run({
      project_type: "merchandise",
      audience: "personal",
      garments: ["Hoodies"],
      quantity_exact: 5,
      sample_first: true,
      development_goal: "decorated_sample",
    });
    assert.equal(db.Project[0].qualification, "development_opportunity");
    assert.equal(db.Project[0].manual_review_required, true);
    assert.match(db.Project[0].qualification_reason, /ambiguous/i);
  });

  test("a band crossing the studio's own minimum asks for the exact count", async () => {
    const { db } = await run({ quantity_band: "24-49", quantity_exact: null, services: ["screen_printing"] }, { guideline_printing: 30 });
    assert.equal(db.Project[0].qualification, "clarification_required");
    assert.equal(db.Project[0].quantity_range, "24–49 pieces");
    assert.ok(db.Project[0].qualification_missing.some((item) => /exact quantity/i.test(item)));
  });
});

describe("printing method and sample quantity are recorded", () => {
  test("printing without a method is stored as to be determined and recommends method review", async () => {
    const fake = fakeBase44({});
    await processLandingIntake(
      fake.sr,
      submission({ services: ["printing"], quantity_exact: 15, quantity_band: "12-23", garments: ["T-shirts"] }),
      { fetchImpl: fakeStorage({}) },
    );
    const project = fake.db.Project[0];
    assert.equal(project.printing_method, "to_be_determined");
    assert.equal(project.qualification, "method_review_required");
    assert.match(project.client_summary, /Printing method — To be determined by the studio/);
  });

  test("one sample before a hundred pieces keeps both quantities in the brief", async () => {
    const fake = fakeBase44({});
    await processLandingIntake(
      fake.sr,
      submission({
        project_type: "merchandise",
        audience: "organization",
        organization_name: "Northline Coffee",
        garments: ["Hoodies"],
        quantity_exact: 100,
        sample_first: true,
        development_goal: "decorated_sample",
        sample_quantity: 1,
        development_future_quantity: "100-249",
        services: ["screen_printing"],
      }),
      { fetchImpl: fakeStorage({}) },
    );
    const project = fake.db.Project[0];
    assert.equal(project.qualification, "development_opportunity");
    assert.equal(project.sample_quantity, 1);
    assert.match(project.client_summary, /1 sample/);
    assert.match(project.client_summary, /later quantity 100–249/);
    assert.doesNotMatch(project.qualification_reason, /ambiguous/i);
  });
});

describe("resolveSeasonalNote", async () => {
  const { resolveSeasonalNote, SEASONAL_NOTE } = await import("../../src/features/intake/content.js");

  test("no settings record: the defaults, quoting Luke 2:10", () => {
    assert.deepEqual(resolveSeasonalNote(undefined), SEASONAL_NOTE);
    assert.equal(SEASONAL_NOTE.reference, "Luke 2:10");
    assert.equal(SEASONAL_NOTE.greeting, "Merry Christmas and Happy New Year!");
  });

  test("a record without the seasonal fields keeps the defaults", () => {
    assert.deepEqual(resolveSeasonalNote({ studio_email: "x@example.com", intake_open: true }), SEASONAL_NOTE);
  });

  test("disabled in settings: not shown", () => {
    assert.equal(resolveSeasonalNote({ seasonal_note_enabled: false }).enabled, false);
  });

  test("edited text is used, trimmed, and typed quotation marks are dropped", () => {
    const note = resolveSeasonalNote({
      seasonal_note_enabled: true,
      seasonal_note_greeting: " Happy Easter! ",
      seasonal_note_reference: "",
      seasonal_note_verse: "“He is risen.”",
    });
    assert.deepEqual(note, { enabled: true, greeting: "Happy Easter!", reference: "", verse: "He is risen." });
  });

  test("returns only the four seasonal fields, never other settings", () => {
    assert.deepEqual(Object.keys(resolveSeasonalNote({ studio_email: "x@example.com" })).sort(), [
      "enabled",
      "greeting",
      "reference",
      "verse",
    ]);
  });
});

describe("public settings (server read for visitors)", async () => {
  const { loadPublicSettings, toPublicSettings, DEFAULT_PUBLIC_SETTINGS } = await import(
    "../../src/lib/public-settings.server.js"
  );
  const { SEASONAL_NOTE } = await import("../../src/features/intake/content.js");
  const serviceRole = (list) => ({ entities: { StudioSetting: { list } } });
  const quiet = (fn) => async () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      await fn();
    } finally {
      console.warn = warn;
    }
  };

  test("greeting switched off: disabled and no greeting text sent", async () => {
    const { seasonal } = await loadPublicSettings(
      serviceRole(async () => [{ seasonal_note_enabled: false, seasonal_note_greeting: "Merry Christmas" }]),
    );
    assert.deepEqual(seasonal, { enabled: false, greeting: "", reference: "", verse: "" });
  });

  test("greeting switched on with edited text: that text", async () => {
    const { seasonal } = await loadPublicSettings(
      serviceRole(async () => [
        {
          seasonal_note_enabled: true,
          seasonal_note_greeting: "Happy New Year!",
          seasonal_note_reference: "Luke 2:10",
          seasonal_note_verse: "Do not be afraid.",
        },
      ]),
    );
    assert.deepEqual(seasonal, { enabled: true, greeting: "Happy New Year!", reference: "Luke 2:10", verse: "Do not be afraid." });
  });

  test("intake closed in settings: closed, with its message", async () => {
    const result = await loadPublicSettings(
      serviceRole(async () => [{ intake_open: false, intake_closed_message: "Back in January." }]),
    );
    assert.equal(result.intake_open, false);
    assert.equal(result.intake_closed_message, "Back in January.");
    const page = await loadPublicSettings(serviceRole(async () => ({ items: [{ intake_open: false, studio_email: "private@example.test" }] })));
    assert.equal(page.intake_open, false);
    assert.equal(page.studio_email, undefined);
  });

  test("no settings record yet: intake open, approved greeting", async () => {
    assert.deepEqual(await loadPublicSettings(serviceRole(async () => [])), DEFAULT_PUBLIC_SETTINGS);
    assert.deepEqual(DEFAULT_PUBLIC_SETTINGS.seasonal, SEASONAL_NOTE);
  });

  test(
    "Base44 error: defaults, no exception",
    quiet(async () => {
      const result = await loadPublicSettings(
        serviceRole(async () => {
          throw Object.assign(new Error("Service unavailable"), { status: 503 });
        }),
      );
      assert.deepEqual(result, DEFAULT_PUBLIC_SETTINGS);
    }),
  );

  test(
    "Base44 doesn't answer: defaults once the timeout passes",
    quiet(async () => {
      const started = Date.now();
      const result = await loadPublicSettings(serviceRole(() => new Promise(() => {})), { timeoutMs: 40 });
      assert.deepEqual(result, DEFAULT_PUBLIC_SETTINGS);
      assert.ok(Date.now() - started < 1000);
    }),
  );

  test("only allowlisted values are ever returned", () => {
    assert.deepEqual(Object.keys(toPublicSettings({})).sort(), [
      "guidelines",
      "intake_closed_message",
      "intake_open",
      "seasonal",
      "studio_phone",
    ]);
    assert.deepEqual(Object.keys(toPublicSettings({}).seasonal).sort(), ["enabled", "greeting", "reference", "verse"]);
    assert.deepEqual(Object.keys(toPublicSettings({}).guidelines).sort(), [
      "design",
      "dtf",
      "embroidery",
      "outerwear",
      "printing",
      "sample",
    ]);
  });
});

/* ---------------- security regression: private studio settings ---------------- */

describe("security: anonymous visitors cannot get studio or owner email addresses", async () => {
  const { readFileSync, readdirSync, statSync } = await import("node:fs");
  const { join, relative } = await import("node:path");
  const { loadPublicSettings } = await import("../../src/lib/public-settings.server.js");
  const root = new URL("../../", import.meta.url).pathname;
  const SECRET_ROW = {
    id: "s1",
    studio_email: "studio-alerts@example.test",
    default_owner_email: "owner@example.test",
    response_hours: 24,
    intake_open: true,
    intake_closed_message: "",
    seasonal_note_enabled: true,
  };

  test("StudioSetting is readable by studio admins only (Base44 access rule)", () => {
    const schema = JSON.parse(readFileSync(join(root, "base44/entities/StudioSetting.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
    assert.deepEqual(schema.rls.read, { user_condition: { role: "admin" } });
    for (const op of ["create", "update", "delete"]) {
      assert.deepEqual(schema.rls[op], { user_condition: { role: "admin" } }, `rls.${op}`);
    }
  });

  test("the public settings function never returns either address, whatever the record holds", async () => {
    const result = await loadPublicSettings({ entities: { StudioSetting: { list: async () => [SECRET_ROW] } } });
    const sent = JSON.stringify(result);
    assert.ok(!sent.includes("example.test"), sent);
    assert.ok(!/studio_email|default_owner_email|@/.test(sent), sent);
  });

  test("no browser code reads StudioSetting directly; only server code and the admin settings page", () => {
    const allowed = new Set([
      "src/lib/studio-core.server.js", // loadSettings — service role, server only
      "src/lib/server-fns.js", // admin-only studioUpdateSettings (requireAdmin)
      "src/lib/public-settings.server.js", // the public allowlist
      "src/routes/_authed/studio.settings.jsx", // studio admins, under the sign-in gate
    ]);
    const offenders = [];
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(js|jsx)$/.test(name) && /entities\.StudioSetting\b/.test(readFileSync(path, "utf8"))) {
          const rel = relative(root, path);
          if (!allowed.has(rel)) offenders.push(rel);
        }
      }
    };
    walk(join(root, "src"));
    assert.deepEqual(offenders, []);
  });

  test("the public settings server function reads through the allowlist, not the raw record", () => {
    const source = readFileSync(join(root, "src/lib/public-settings-fns.js"), "utf8");
    assert.match(source, /loadPublicSettings\(context\.getBase44\(\)\.asServiceRole\)/);
    assert.doesNotMatch(source, /entities\.StudioSetting/);
  });
});

/* ---------------- public submission rate limiting ---------------- */

describe("submission rate limiting (per visitor IP, server side)", async () => {
  const {
    checkSubmissionLimit,
    clientAddress,
    hashAddress,
    normalizeContact,
    rateLimitMessage,
    SUBMISSION_LIMITS,
    CONTACT_LIMITS,
    GLOBAL_LIMITS,
    LIMIT_TIMEOUT_MS,
  } = await import("../../src/lib/rate-limit.server.js");
  const MIN = 60 * 1000;
  // In-memory SubmissionThrottle. Every call yields once, like a network round trip, so concurrent
  // checks interleave the way they would against Base44. Base44 stamps created_date on insert.
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  const store = () => {
    const rows = [];
    let seq = 0;
    return {
      rows,
      entities: {
        SubmissionThrottle: {
          // Like @base44/sdk: filter(query, options) returns one page, not an array.
          filter: async ({ key }, { sort, limit }) => {
            await tick();
            assert.equal(sort, "-attempt_at");
            const items = rows
              .filter((r) => r.key === key)
              .sort((a, b) => b.attempt_at.localeCompare(a.attempt_at))
              .map((r) => ({ ...r }));
            return { items: items.slice(0, limit), has_more: items.length > limit, next_cursor: null };
          },
          create: async (row) => {
            await tick();
            const saved = { ...row, id: `r${String(++seq).padStart(4, "0")}`, created_date: row.attempt_at };
            rows.push(saved);
            return { ...saved };
          },
          delete: async (id) => {
            await tick();
            const i = rows.findIndex((r) => r.id === id);
            if (i >= 0) rows.splice(i, 1);
          },
        },
      },
    };
  };
  const quiet = async (fn) => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      return await fn();
    } finally {
      console.warn = warn;
    }
  };

  test("limits are 5 per 15 minutes and 20 per 24 hours", () => {
    assert.deepEqual(SUBMISSION_LIMITS, [
      { windowMs: 15 * MIN, max: 5 },
      { windowMs: 24 * 60 * MIN, max: 20 },
    ]);
  });

  test("the sixth submission within 15 minutes is refused, with a retry time", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    for (let i = 0; i < 5; i++) {
      assert.equal((await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: t0 + i * MIN })).allowed, true);
    }
    const sixth = await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: t0 + 5 * MIN });
    assert.equal(sixth.allowed, false);
    assert.equal(sixth.retryAfterSeconds, 10 * 60); // the first attempt leaves the window at t0 + 15 min
    assert.equal(sr.rows.length, 5, "a refused attempt is not recorded");
  });

  test("allowed again once the window has passed", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    for (let i = 0; i < 5; i++) await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "order", now: t0 + i });
    assert.equal((await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "order", now: t0 + 16 * MIN })).allowed, true);
  });

  test("the daily limit holds even when spread out", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T00:00:00Z");
    for (let i = 0; i < 20; i++) {
      assert.equal((await checkSubmissionLimit(sr, { ip: "198.51.100.2", form: "inquiry", now: t0 + i * 20 * MIN })).allowed, true);
    }
    assert.equal((await checkSubmissionLimit(sr, { ip: "198.51.100.2", form: "inquiry", now: t0 + 20 * 20 * MIN })).allowed, false);
  });

  test("different visitors are counted separately; the IP itself is never stored", async () => {
    const sr = store();
    for (let i = 0; i < 5; i++) await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: 1e12 + i });
    assert.equal((await checkSubmissionLimit(sr, { ip: "203.0.113.8", form: "landing", now: 1e12 + 10 })).allowed, true);
    assert.ok(!JSON.stringify(sr.rows).includes("203.0.113"));
    assert.equal(sr.rows[0].key, await hashAddress("203.0.113.7"));
  });

  test("with the hash secret set, keys are HMACs that cannot be recomputed without it", async () => {
    const sr = store();
    await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", secret: "s3cret-one", now: 1e12 });
    const key = sr.rows[0].key;
    assert.match(key, /^[0-9a-f]{64}$/);
    assert.equal(key, await hashAddress("203.0.113.7", "s3cret-one"));
    assert.notEqual(key, await hashAddress("203.0.113.7"), "differs from the public fallback hash");
    assert.notEqual(key, await hashAddress("203.0.113.7", "s3cret-two"), "depends on the secret");
    const { createHmac } = await import("node:crypto");
    assert.equal(key, createHmac("sha256", "s3cret-one").update("203.0.113.7").digest("hex"), "standard HMAC-SHA-256");
  });

  test("simultaneous submissions cannot slip past the limit", async () => {
    const sr = store();
    const now = Date.parse("2026-12-08T10:00:00Z");
    const results = await Promise.all(
      Array.from({ length: 12 }, () => checkSubmissionLimit(sr, { ip: "203.0.113.9", form: "landing", now })),
    );
    assert.equal(results.filter((r) => r.allowed).length, 5);
    assert.ok(results.filter((r) => !r.allowed).every((r) => r.retryAfterSeconds === 15 * 60));
    assert.equal(sr.rows.length, 5, "refused attempts remove their own record");
  });

  test("a refused visitor is allowed again exactly when the stated wait is over", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    for (let i = 0; i < 5; i++) await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: t0 + i * MIN });
    const refused = await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: t0 + 6 * MIN });
    assert.equal(refused.allowed, false);
    const at = t0 + 6 * MIN + refused.retryAfterSeconds * 1000;
    assert.equal((await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: at - 1000 })).allowed, false);
    assert.equal((await checkSubmissionLimit(sr, { ip: "203.0.113.7", form: "landing", now: at })).allowed, true);
  });

  test("a hanging Base44 call lets the submission through after the timeout", async () => {
    const hanging = { entities: { SubmissionThrottle: { create: () => new Promise(() => {}), filter: () => new Promise(() => {}) } } };
    const started = Date.now();
    const result = await quiet(() => checkSubmissionLimit(hanging, { ip: "203.0.113.7", form: "landing", timeoutMs: 50 }));
    assert.deepEqual(result, { allowed: true, reason: "timeout" });
    assert.ok(Date.now() - started < 1000);
    assert.equal(LIMIT_TIMEOUT_MS, 2500);
  });

  test("uses only Cloudflare's cf-connecting-ip, never a forgeable x-forwarded-for", () => {
    assert.equal(clientAddress(new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" })), "203.0.113.7");
    assert.equal(clientAddress(new Headers({ "x-forwarded-for": "1.2.3.4" })), null);
  });

  test("an IPv6 visitor counts by /64, so rotating within their own block does not help", () => {
    const ip = (value) => clientAddress(new Headers({ "cf-connecting-ip": value }));
    assert.equal(ip("2001:db8:a:b:1:2:3:4"), "2001:db8:a:b::/64");
    assert.equal(ip("2001:0db8:000a:000b:ffff::9"), "2001:db8:a:b::/64");
    assert.equal(ip("2001:db8::1"), "2001:db8:0:0::/64");
    assert.equal(ip("::1"), "0:0:0:0::/64");
  });

  test("the refusal message gives the actual wait and says the answers are kept", () => {
    assert.match(rateLimitMessage(30), /about a minute\. Your answers are still here\.$/);
    assert.match(rateLimitMessage(12 * 60), /about 12 minutes/);
    assert.match(rateLimitMessage(5 * 3600), /about 5 hours/);
  });

  test("fails open: no IP, or a Base44 error, never blocks a genuine lead", async () => {
    assert.equal((await quiet(() => checkSubmissionLimit(store(), { ip: null, form: "landing" }))).allowed, true);
    const broken = { entities: { SubmissionThrottle: { filter: async () => { throw new Error("503"); }, create: async () => { throw new Error("503"); } } } };
    assert.deepEqual(await quiet(() => checkSubmissionLimit(broken, { ip: "203.0.113.7", form: "landing" })), { allowed: true, reason: "error" });
    const missing = { entities: {} }; // SubmissionThrottle not in the schema
    assert.deepEqual(await quiet(() => checkSubmissionLimit(missing, { ip: "203.0.113.7", form: "landing" })), { allowed: true, reason: "error" });
  });

  test("contact and global limits: 3 per 15 minutes / 6 per day per contact, 50 an hour overall", () => {
    assert.deepEqual(CONTACT_LIMITS, [
      { windowMs: 15 * MIN, max: 3 },
      { windowMs: 24 * 60 * MIN, max: 6 },
    ]);
    assert.deepEqual(GLOBAL_LIMITS, [{ windowMs: 60 * MIN, max: 50 }]);
    assert.equal(normalizeContact("  Client@Example.COM "), "client@example.com");
    assert.equal(normalizeContact("+1 (704) 555-0199"), "17045550199");
    assert.equal(normalizeContact("12"), "");
  });

  const guarded = { contactLimits: CONTACT_LIMITS, globalLimits: GLOBAL_LIMITS };

  test("one inbox cannot be flooded from many addresses", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    for (let i = 0; i < 3; i++) {
      const ok = await checkSubmissionLimit(sr, { ...guarded, ip: `203.0.113.${i + 1}`, contact: "victim@example.com", form: "inquiry", now: t0 + i });
      assert.equal(ok.allowed, true);
      assert.deepEqual(ok.counted, ["ip", "contact", "global"]);
    }
    const fourth = await checkSubmissionLimit(sr, { ...guarded, ip: "203.0.113.50", contact: "victim@example.com", form: "inquiry", now: t0 + 3 });
    assert.equal(fourth.allowed, false);
    assert.deepEqual(fourth.limitedBy, ["contact"]);
    assert.equal(sr.rows.length, 9, "the refused attempt left no record in any bucket");
    const other = await checkSubmissionLimit(sr, { ...guarded, ip: "203.0.113.50", contact: "someone@example.com", form: "inquiry", now: t0 + 4 });
    assert.equal(other.allowed, true, "the refused visitor's address was not charged");
  });

  test("without a visitor address the contact and global limits still apply", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    const first = await quiet(() => checkSubmissionLimit(sr, { ...guarded, ip: null, contact: "a@example.com", form: "landing", now: t0 }));
    assert.deepEqual([first.allowed, first.reason, first.counted], [true, "no_ip", ["contact", "global"]]);
    for (let i = 1; i < 3; i++) await quiet(() => checkSubmissionLimit(sr, { ...guarded, ip: null, contact: "a@example.com", form: "landing", now: t0 + i }));
    const limited = await quiet(() => checkSubmissionLimit(sr, { ...guarded, ip: null, contact: "a@example.com", form: "landing", now: t0 + 3 }));
    assert.equal(limited.allowed, false);
  });

  test("a distributed flood cannot lock out customers: past the ceiling it is saved with emails held", async () => {
    const sr = store();
    const t0 = Date.parse("2026-12-08T10:00:00Z");
    const results = [];
    for (let i = 0; i < 55; i++) {
      results.push(await checkSubmissionLimit(sr, { ...guarded, secret: "s", ip: `198.51.100.${i}`, contact: `p${i}@example.com`, form: "landing", now: t0 + i * 1000 }));
    }
    assert.equal(results.filter((r) => r.allowed).length, 55, "nobody is refused for the site-wide count");
    assert.equal(results.filter((r) => r.emailsHeld).length, 5, "the 51st onwards send no email");
    assert.equal(results[49].emailsHeld, false);
    assert.equal(sr.rows.filter((r) => r.key === "global").length, 55, "the flood stays measured");
    const keys = sr.rows.map((r) => r.key);
    assert.ok(keys.every((k) => k === "global" || /^[0-9a-f]{64}$/.test(k)));
    assert.ok(!keys.some((k) => k.includes("198.51.100") || k.includes("@")));
  });

  test("simultaneous submissions to one contact from different addresses cannot slip past", async () => {
    const sr = store();
    const now = Date.parse("2026-12-08T10:00:00Z");
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => checkSubmissionLimit(sr, { ...guarded, ip: `203.0.113.${i}`, contact: "x@example.com", form: "order", now })),
    );
    assert.equal(results.filter((r) => r.allowed).length, 3);
  });

  test("every public submission handler is guarded", async () => {
    const { readFileSync } = await import("node:fs");
    const root = new URL("../../", import.meta.url).pathname;
    assert.match(readFileSync(root + "src/lib/intake-fns.js", "utf8"), /guardSubmission\(sr, "landing", \{ contact: data\.contact \}\)/);
    const fns = readFileSync(root + "src/lib/server-fns.js", "utf8");
    assert.match(fns, /sendStudioMessage[\s\S]*?guardSubmission\(sr, "message", \{ contact: data\.email \}\)[\s\S]*?StudioMessage\.create/);
    // The retired intakes (/begin, /order) have no server handlers left to abuse.
    for (const retired of ["submitInquiry", "submitOrder", "getOrderDefaults", "reorderLastOrder"]) {
      assert.equal(new RegExp(`export const ${retired}\\b`).test(fns), false, retired);
    }
  });

  test("the guard reads the hash secret from Base44 secrets and reports its outcome without the address", async () => {
    const { readFileSync } = await import("node:fs");
    const root = new URL("../../", import.meta.url).pathname;
    const guard = readFileSync(root + "src/lib/submission-guard.server.js", "utf8");
    assert.match(guard, /import \{ secrets \} from "base44:runtime"/);
    assert.match(guard, /secrets\.get\(HASH_SECRET_NAME\)/);
    assert.match(guard, /setResponseHeader\("X-ORA-Throttle", `\$\{outcome\}; \$\{secret \? "hmac" : "fallback-hash"\}; \$\{detail\}`\)/);
    assert.match(guard, /contactLimits: CONTACT_LIMITS,\s*globalLimits: GLOBAL_LIMITS/);
    // The header is built only from the outcome, the secret's presence and bucket names.
    assert.doesNotMatch(guard, /X-ORA-Throttle[^\n]*\b(ip|key|contact|headers)\b/);
    assert.doesNotMatch(guard, /x-ora-diagnose|X-ORA-Seen-Address/i, "the address diagnostic is removed");
    assert.match(guard, /return \{ emailsHeld: Boolean\(result\.emailsHeld\) \}/);
  });
});

/* ---------------- outgoing email safety ---------------- */

describe("outgoing emails", async () => {
  const { trustedOrigin, resolveOrigin, PUBLISHED_ORIGIN, emailFirstName, emailProjectTitle } = await import(
    "../../src/lib/studio-core.server.js"
  );

  test("links use only the studio's own hosts", () => {
    assert.equal(trustedOrigin("https://uppish-ora-studio-flow.base44.app/x"), "https://uppish-ora-studio-flow.base44.app");
    assert.equal(trustedOrigin("http://www.oracollectivestudios.com"), "https://www.oracollectivestudios.com");
    assert.equal(
      trustedOrigin("https://preview-sandbox--6b10371899fcac0713172fd2--b-993e8e8.base44.app"),
      "https://preview-sandbox--6b10371899fcac0713172fd2--b-993e8e8.base44.app",
    );
    assert.equal(trustedOrigin("https://evil.example"), null);
    assert.equal(trustedOrigin("https://someone-else.base44.app"), null);
    assert.equal(trustedOrigin("https://oracollectivestudios.com.evil.example"), null);
    assert.equal(resolveOrigin("https://evil.example"), PUBLISHED_ORIGIN, "a forged origin falls back to the published site");
  });

  test("visitor-written text in customer emails carries no links or markup", () => {
    assert.equal(emailFirstName("Ada Lovelace"), "Ada");
    assert.equal(emailFirstName("evil.example/claim Smith"), "friend");
    assert.equal(emailFirstName("https://evil.example"), "friend");
    assert.equal(emailProjectTitle("Team kits — visit www.evil.example now <b>"), "Team kits — visit now");
    assert.equal(emailProjectTitle("Acme Inc. — Team uniforms"), "Acme Inc. — Team uniforms");
    assert.equal(emailProjectTitle(""), "your project");
    assert.ok(emailProjectTitle("x".repeat(500)).length <= 120);
  });
});

describe("sign-in return path (email deep links)", async () => {
  const { sanitizeReturnTo } = await import("../../src/lib/authReturnTo.js");
  const withWindow = (fn) => {
    const had = Object.prototype.hasOwnProperty.call(globalThis, "window");
    const previous = globalThis.window;
    globalThis.window = { location: { origin: "https://ora.test", search: "" } };
    try {
      return fn();
    } finally {
      if (had) globalThis.window = previous;
      else delete globalThis.window;
    }
  };
  test("an email link's tab and card anchor survive sign-in", () =>
    withWindow(() => {
      assert.equal(sanitizeReturnTo("https://ora.test/projects/ORA-2026-0007?tab=overview#payment"), "/projects/ORA-2026-0007?tab=overview#payment");
      assert.equal(sanitizeReturnTo("/studio/projects/ORA-2026-0007?tab=payments&focus=finance"), "/studio/projects/ORA-2026-0007?tab=payments&focus=finance");
    }));
  test("anything but a plain element id after # is dropped; other sites and auth pages are refused", () =>
    withWindow(() => {
      assert.equal(sanitizeReturnTo("/projects/X#javascript:alert(1)"), "/projects/X");
      assert.equal(sanitizeReturnTo("/projects/X#a%20b"), "/projects/X");
      assert.equal(sanitizeReturnTo("https://evil.test/projects/X#payment"), "/");
      assert.equal(sanitizeReturnTo("/.//evil.test#payment"), "/");
      assert.equal(sanitizeReturnTo("/reset-password?token=abc#x"), "/");
    }));
});

describe("a submission the intake can actually produce", () => {
  // The development pathway asks for a garment and a sample count, never a production band or an
  // audience, so both arrive as "". A schema that rejects them refuses the whole request, which the
  // browser can only report as an unreachable studio.
  const development = {
    idempotency_key: "regression-key-0001",
    project_type: "sample_development",
    audience: "",
    organization_name: "Test Brand",
    garments: [GARMENTS.find((g) => /hood/i.test(g)) ?? GARMENTS[0]],
    quantity_band: "",
    quantity_exact: null,
    quantity_undecided: false,
    sample_first: false,
    design_count: "one",
    services: [],
    process_stage: "",
    development_goal: DEVELOPMENT_GOALS[0].value,
    development_evaluate: [],
    development_future_quantity: QUANTITY_BANDS[2].value,
    sample_quantity: 3,
    reorder_reference: "",
    reorder_prior_email: "",
    reorder_changes: [],
    deadline_kind: "flexible",
    deadline_is_event: false,
    requested_date: "",
    fulfilment_method: "undecided",
    involvement: "guided",
    decoration_methods: [],
    details: "",
    files: [],
    name: "Test Tester",
    email: "tester@example.com",
    phone: "",
    preferred_contact: "email",
    intake_seconds: 120,
    honeypot: "",
    origin: "https://ora.test",
  };

  const issues = (result) => (result.success ? "" : JSON.stringify(result.error.issues));

  test("sample and development work submits with no band and no audience", () => {
    const result = intakeSubmissionSchema.safeParse(development);
    assert.equal(result.success, true, issues(result));
  });

  test("an exact count with no band, and guidance with no audience, both submit", () => {
    const exact = intakeSubmissionSchema.safeParse({
      ...development,
      project_type: "uniforms",
      audience: "organization",
      quantity_band: "",
      quantity_exact: 40,
      development_goal: "",
      development_future_quantity: "",
      sample_quantity: null,
    });
    assert.equal(exact.success, true, issues(exact));

    const guidance = intakeSubmissionSchema.safeParse({
      ...development,
      project_type: "guidance",
      garments: [],
      quantity_band: "",
      development_goal: "",
      development_future_quantity: "",
      sample_quantity: null,
    });
    assert.equal(guidance.success, true, issues(guidance));
  });

  test("the timing figure the browser sends stays inside the server's 24-hour ceiling", () => {
    assert.equal(intakeSubmissionSchema.safeParse({ ...development, intake_seconds: 86400 }).success, true);
    assert.equal(intakeSubmissionSchema.safeParse({ ...development, intake_seconds: 86401 }).success, false);
  });
});
test("guidance needs either a meaningful idea or an uploaded reference", () => {
  const draft = { project_type: "guidance", details: "", files: [], deadline_kind: "flexible" };
  assert.ok(validateChapter(1, draft).details);
  assert.ok(validateChapter(1, { ...draft, details: "   a few words  " }).details);
  assert.deepEqual(validateChapter(1, { ...draft, details: "Our team needs 30 embroidered polos." }), {});
  assert.deepEqual(validateChapter(1, { ...draft, files: [{ file_name: "reference.png" }] }), {});
});
test("calling back needs a number while email alone can proceed", () => {
  const draft = { project_type: "guidance", name: "Test Person", email: "test@example.test", phone: "", preferred_contact: "phone", organization_name: "" };
  assert.ok(validateChapter(2, draft).phone);
  assert.equal(validateChapter(2, { ...draft, preferred_contact: "email" }).phone, undefined);
});

test("guest inquiry to portal: studio alert, email claim, access and safe retry", async () => {
  const { sr, db, emails } = fakeBase44();
  const request = submission();
  const opts = { origin: "https://ora.test", fetchImpl: fakeStorage({}) };
  const saved = await processLandingIntake(sr, request, opts);
  const user = { email: "jordan@example.com" };
  const other = { email: "different@example.com" };
  const project = db.Project[0];
  assert.equal(saved.portal_ready, false);
  assert.equal(isOwner(user, project), false);
  assert.ok(emails.some((e) => e.to === "studio@example.test"));
  const message = emails.find((e) => e.to === user.email);
  const token = new URL(message.variables.portal_url).searchParams.get("t");
  assert.equal((await redeemClaim(sr, { token, user: other })).code, "wrong_account");
  assert.equal(isOwner(user, project), false);
  assert.equal((await redeemClaim(sr, { token, user })).project_code, saved.project_code);
  assert.equal(isOwner(user, project), true);
  assert.equal(isOwner(other, project), false);
  assert.equal((await redeemClaim(sr, { token, user })).already, true);
  assert.equal(db.ProjectEvent.filter((e) => e.type === "client_email_confirmed").length, 1);
  assert.equal((await processLandingIntake(sr, request, { ...opts, user })).portal_ready, true);
  assert.equal((await processLandingIntake(sr, request, { ...opts, user: other })).portal_ready, false);
  assert.equal(emails.length, 2);
  assert.equal(db.Project.length, 1);
});

test("callback with email routes to the correct inbox and shows the number in the studio alert", async () => {
  const { sr, db, emails } = fakeBase44();
  const data = submission({ phone: "7045550100", preferred_contact: "phone", contact: "old@example.com" });
  assert.equal(data.contact, data.email);
  const saved = await processLandingIntake(sr, data, { origin: "https://ora.test" });
  assert.equal(saved.reply_by_phone, true);
  assert.equal(db.Project[0].preferred_contact, "Phone");
  const alert = emails.find((e) => e.template_name === "StudioInquiryAlert");
  assert.equal(alert.variables.phone, data.phone);
  assert.equal(alert.variables.reply_method, "Call");
  assert.equal(emails.find((e) => e.template_name === "InquiryConfirmation").to, data.email.toLowerCase());
});

test("separate briefs from the same contact with the same quantity and garment survive", async () => {
  const { sr, db } = fakeBase44();
  const now = Date.parse("2026-12-09T15:00:00Z");
  for (const [i, patch] of [{}, { details: "Second team, navy instead of cream" }, { organization_name: "Cedar School" }, { preferred_contact: "phone", phone: "7045550111" }].entries()) {
    const result = await processLandingIntake(sr, submission({ ...patch, idempotency_key: "distinct-key-" + i }), { now: now + i * 15000 });
    assert.equal(result.duplicate, false);
  }
  assert.equal(db.Project.length, 4);
});

test("replacement artwork with the same name is not silently dropped", async () => {
  const { sr, db } = fakeBase44();
  for (const i of [1, 2]) {
    const file = { ...logoFile, file_uri: logoFile.file_uri.replace(".png", i + ".png") };
    await processLandingIntake(sr, submission({ idempotency_key: "artwork-key-" + i, files: [file] }), { fetchImpl: fakeStorage({ [file.file_uri]: bytes.png }) });
  }
  assert.equal(db.ProjectFile.length, 2);
});

test("a tagged brief keeps campaign data internal and does not change qualification or client emails", async () => {
  const { sr, db, emails } = fakeBase44();
  const campaign = "instagram/social/launch-01";
  const result = await processLandingIntake(sr, submission({campaign}), { origin:"https://ora.test" });
  assert.equal(db.Project[0].inquiry_campaign, campaign);
  assert.equal(JSON.stringify([result,emails]).includes(campaign),false);
  assert.equal(submission({ campaign: "x@y.test/mail/private" }).campaign,"");
});
