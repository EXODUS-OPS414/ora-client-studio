// Unit tests for the intake rules and the landing submission handler.
//   node --import ./tests/unit/alias-loader.mjs --test tests/unit/
// The handler runs against an in-memory stand-in for the Base44 service-role client.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  checkUploadCandidate,
  intakeSubmissionSchema,
  parseContact,
  validateChapter,
} from "../../src/features/intake/schema.js";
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
    StudioSetting: [{ studio_email: "studio@example.test", response_hours: 24, ...settings }],
  };
  const emails = [];
  let id = 0;
  const matches = (row, query) => Object.entries(query).every(([k, v]) => row[k] === v);
  const entity = (name) => ({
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
    garments: ["T-shirts", "Hoodies & sweats"],
    quantity: "50–99",
    development_stage: "Artwork ready",
    involvement: "guided",
    details: "Navy and cream.",
    files: [],
    name: "Jordan Ellis",
    contact: "Jordan@Example.com",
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
  const blank = { project_type: "", garments: [], quantity: "", development_stage: "", involvement: "", details: "", name: "", contact: "" };
  test("chapter I requires all four answers", () => {
    assert.deepEqual(Object.keys(validateChapter(0, blank)).sort(), ["development_stage", "garments", "project_type", "quantity"]);
  });
  test("chapter II requires involvement only", () => {
    assert.deepEqual(Object.keys(validateChapter(1, blank)), ["involvement"]);
  });
  test("chapter III requires a name and an email or phone", () => {
    assert.deepEqual(Object.keys(validateChapter(2, blank)).sort(), ["contact", "name"]);
    assert.deepEqual(validateChapter(2, { ...blank, name: "Jo", contact: "704 555 0199" }), {});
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
  test("rejects unknown options, missing garments, bad contact and too many files", () => {
    assert.throws(() => submission({ project_type: "pricing" }));
    assert.throws(() => submission({ garments: [] }));
    assert.throws(() => submission({ contact: "nope" }));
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
    assert.equal(project.development_stage, "Artwork ready");
    assert.equal(project.budget_range, undefined);
    assert.equal(project.email_status, "sent");
    assert.equal(project.file_count, 1);
    assert.equal(db.ProjectLineItem.length, 2);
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

  test("phone lead: stores the phone, alerts the studio, sends no client email", async () => {
    const { sr, db, emails } = fakeBase44();
    const result = await processLandingIntake(sr, submission({ contact: "+1 (704) 555-0199" }), { fetchImpl: fakeStorage({}) });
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
    await processLandingIntake(sr, submission({ contact: "7045550199" }), { fetchImpl: fakeStorage({}) });
    assert.equal(emails.length, 0);
    assert.ok(db.AutomationLog.some((l) => l.event === "studio_inquiry_alert_email" && l.status === "failed"));
  });
});

/* ---------------- seasonal greeting settings ---------------- */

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

describe("loadSeasonalNote (server read for the first paint)", async () => {
  const { loadSeasonalNote } = await import("../../src/lib/seasonal.server.js");
  const { SEASONAL_NOTE } = await import("../../src/features/intake/content.js");
  const clientReturning = (list) => ({ entities: { StudioSetting: { list } } });
  const quiet = (fn) => async () => {
    const warn = console.warn;
    console.warn = () => {};
    try {
      await fn();
    } finally {
      console.warn = warn;
    }
  };

  test("greeting switched off in settings: disabled, so the page renders no greeting", async () => {
    const note = await loadSeasonalNote(
      clientReturning(async () => [{ seasonal_note_enabled: false, seasonal_note_greeting: "Merry Christmas" }]),
    );
    assert.deepEqual(note, { enabled: false, greeting: "", reference: "", verse: "" });
  });

  test("greeting switched on with edited text: that text", async () => {
    const note = await loadSeasonalNote(
      clientReturning(async () => [
        {
          seasonal_note_enabled: true,
          seasonal_note_greeting: "Happy New Year!",
          seasonal_note_reference: "Luke 2:10",
          seasonal_note_verse: "Do not be afraid.",
        },
      ]),
    );
    assert.deepEqual(note, { enabled: true, greeting: "Happy New Year!", reference: "Luke 2:10", verse: "Do not be afraid." });
  });

  test("no settings record yet: the approved default", async () => {
    assert.deepEqual(await loadSeasonalNote(clientReturning(async () => [])), SEASONAL_NOTE);
  });

  test(
    "Base44 error: the approved default, no exception",
    quiet(async () => {
      const note = await loadSeasonalNote(
        clientReturning(async () => {
          throw Object.assign(new Error("Service unavailable"), { status: 503 });
        }),
      );
      assert.deepEqual(note, SEASONAL_NOTE);
    }),
  );

  test(
    "Base44 doesn't answer: the approved default once the timeout passes",
    quiet(async () => {
      const started = Date.now();
      const note = await loadSeasonalNote(clientReturning(() => new Promise(() => {})), { timeoutMs: 40 });
      assert.deepEqual(note, SEASONAL_NOTE);
      assert.ok(Date.now() - started < 1000);
    }),
  );

  test("never returns other studio settings", async () => {
    const note = await loadSeasonalNote(
      clientReturning(async () => [{ studio_email: "studio@example.com", default_owner_email: "owner@example.com" }]),
    );
    assert.deepEqual(Object.keys(note).sort(), ["enabled", "greeting", "reference", "verse"]);
    assert.ok(!JSON.stringify(note).includes("example.com"));
  });
});
