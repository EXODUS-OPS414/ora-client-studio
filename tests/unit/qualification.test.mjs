// Qualification engine, quantity ranges and the adaptive intake rules.
//   node --import ./tests/unit/alias-loader.mjs --test tests/unit/qualification.test.mjs
//
// These tests pin the studio's stated policy: a band is a range and is never assumed to meet a
// minimum; an 11-piece organizational order and a small replenishment are reviewed, never
// auto-quoted; selecting "sample" cannot turn a small personal order into a quote-ready one.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  PRODUCTION_AUTHORIZATION_COPY,
  QUALIFICATIONS,
  applicableGuideline,
  nextStepCopy,
  nextStepFor,
  needsGarments,
  printingMethodFor,
  needsQuantity,
  qualify,
  quantityStatus,
  resolveGuidelines,
} from "../../src/features/intake/qualification.js";
import {
  applyChange,
  isBelowGuideline,
  isCrossingGuideline,
  sanitizeDraft,
  validateChapter,
} from "../../src/features/intake/schema.js";

const ORG = {
  project_type: "uniforms",
  audience: "organization",
  organization_name: "Lakeside Hockey Association",
  garments: ["Quarter-zips"],
  services: ["embroidery"],
  process_stage: "artwork_ready",
};
const qualifyOrg = (overrides = {}, settings = {}) => qualify({ ...ORG, ...overrides }, settings);

/* ---------------- quantity ranges ---------------- */

describe("quantity ranges are never collapsed to one number", () => {
  test("a band that sits wholly below the minimum is below", () => {
    assert.equal(quantityStatus({ quantity_band: "12-23" }, 24), "below");
    assert.equal(quantityStatus({ quantity_band: "24-49" }, 24), "meets");
  });

  test("a band that straddles the minimum crosses it and is not assumed to meet it", () => {
    assert.equal(quantityStatus({ quantity_band: "24-49" }, 30), "crosses");
    assert.equal(quantityStatus({ quantity_band: "50-99" }, 50), "meets");
  });

  test("an open-ended band crosses a minimum above its floor", () => {
    assert.equal(quantityStatus({ quantity_band: "500+" }, 600), "crosses");
    assert.equal(quantityStatus({ quantity_band: "500+" }, 250), "meets");
  });

  test("an exact count is a range of one", () => {
    assert.equal(quantityStatus({ quantity_exact: 11 }, 12), "below");
    assert.equal(quantityStatus({ quantity_exact: 12 }, 12), "meets");
  });

  test("an undecided quantity is unknown, never below", () => {
    assert.equal(quantityStatus({ quantity_undecided: true }, 24), "unknown");
    assert.equal(quantityStatus({ quantity_band: "still_determining" }, 24), "unknown");
  });
});

/* ---------------- the required scenarios ---------------- */

describe("the scenarios the studio named", () => {
  test("an 11-piece organizational order is an exception review, not a quote", () => {
    const result = qualifyOrg({ quantity_exact: 11 });
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.equal(result.manualReviewRequired, true);
    assert.match(result.reason, /below the 12-piece guideline/);
    assert.match(result.guideline, /Embroidery/);
  });

  test("an 11-piece order on a 24-piece printing minimum is an exception review", () => {
    const result = qualifyOrg({ quantity_exact: 11, services: ["screen_printing"] });
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.match(result.reason, /24-piece guideline/);
  });

  test("a three-piece existing-client replenishment is a reorder review", () => {
    const result = qualify({
      project_type: "reorder",
      quantity_exact: 3,
      reorder_changes: ["same"],
      garments: [],
    });
    assert.equal(result.outcome, QUALIFICATIONS.REORDER_REVIEW);
    assert.equal(result.manualReviewRequired, true);
    assert.match(result.nextAction, /previous project/);
  });

  test("a small replenishment filed as a normal order still reaches exception review", () => {
    const result = qualifyOrg({ quantity_exact: 3, low_volume_reason: "replenishing" });
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.match(result.reason, /replenishing/i);
  });

  test("a five-piece personal hoodie does not become quote-ready by selecting a sample", () => {
    const result = qualify({
      project_type: "merchandise",
      audience: "personal",
      garments: ["Hoodies"],
      quantity_exact: 5,
      sample_first: true,
      development_goal: "decorated_sample",
      services: ["screen_printing"],
    });
    assert.notEqual(result.outcome, QUALIFICATIONS.READY_FOR_QUOTE_REVIEW);
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.equal(result.manualReviewRequired, true);
    assert.match(result.reason, /ambiguous/i);
    assert.ok(result.missing.some((item) => /development work or a production order/.test(item)));
  });

  test("the same personal hoodie without a sample is outside standard scope", () => {
    const result = qualify({
      project_type: "merchandise",
      audience: "personal",
      garments: ["Hoodies"],
      quantity_exact: 5,
      services: ["screen_printing"],
    });
    assert.equal(result.outcome, QUALIFICATIONS.OUTSIDE_STANDARD_SCOPE);
  });

  test("a range crossing a custom minimum asks for the exact count instead of assuming", () => {
    const result = qualifyOrg(
      { quantity_band: "24-49", services: ["screen_printing"] },
      { guideline_printing: 30 },
    );
    assert.equal(result.outcome, QUALIFICATIONS.CLARIFICATION_REQUIRED);
    assert.equal(result.manualReviewRequired, true);
    assert.match(result.reason, /straddles the 30-piece guideline/);
    assert.ok(result.missing.some((item) => /exact quantity/i.test(item)));
  });
});

/* ---------------- guidelines ---------------- */

describe("production guidelines", () => {
  test("screen printing and DTF are separate minimums", () => {
    const guidelines = resolveGuidelines({});
    assert.equal(applicableGuideline({ services: ["screen_printing"] }, guidelines).pieces, guidelines.printing);
    assert.equal(applicableGuideline({ services: ["dtf_printing"] }, guidelines).pieces, guidelines.dtf);
    assert.notEqual(guidelines.printing, guidelines.dtf);
  });

  test("15 pieces qualifies for DTF but not for screen printing", () => {
    const dtf = qualifyOrg({ quantity_exact: 15, services: ["dtf_printing"] });
    assert.equal(dtf.outcome, QUALIFICATIONS.READY_FOR_QUOTE_REVIEW);
    const screen = qualifyOrg({ quantity_exact: 15, services: ["screen_printing"] });
    assert.equal(screen.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
  });

  // Corrected policy: an unchosen printing method is never treated as screen printing.
  test("a generic printing answer leaves the method to the studio, with no minimum applied", () => {
    const guidelines = resolveGuidelines({});
    const guide = applicableGuideline({ services: ["printing"] }, guidelines);
    assert.equal(guide.pieces, null, "screen printing is not assumed");
    assert.equal(guide.pending, true);
    assert.match(guide.label, /to be determined/i);
    assert.match(guide.label, new RegExp(`screen ${guidelines.printing} or DTF ${guidelines.dtf}`));
  });

  test("the studio's own numbers are used, and the strictest applies", () => {
    const guide = applicableGuideline({ services: ["dtf_printing", "embroidery"] }, resolveGuidelines({ guideline_dtf: 6, guideline_embroidery: 18 }));
    assert.equal(guide.pieces, 18);
    assert.match(guide.label, /Embroidery/);
  });

  test("custom manufacturing stays supplier-dependent instead of inventing a number", () => {
    const result = qualifyOrg({ project_type: "custom_garment", quantity_exact: 40, services: ["custom_development"] });
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.match(result.guideline, /supplier-dependent/);
  });
});

/* ---------------- priorities and boundaries ---------------- */

describe("qualification priorities", () => {
  test("a reorder outranks a quantity exception", () => {
    const result = qualify({ project_type: "reorder", quantity_exact: 1, reorder_changes: ["sizes"] });
    assert.equal(result.outcome, QUALIFICATIONS.REORDER_REVIEW);
  });

  test("an undecided quantity is a clarification, never outside scope", () => {
    const result = qualifyOrg({ quantity_undecided: true });
    assert.equal(result.outcome, QUALIFICATIONS.CLARIFICATION_REQUIRED);
    assert.ok(result.missing.some((item) => /how many pieces/i.test(item)));
  });

  test("missing artwork alone never forces a consultation", () => {
    const result = qualifyOrg({ quantity_exact: 60, artwork_status: "" });
    assert.equal(result.outcome, QUALIFICATIONS.READY_FOR_QUOTE_REVIEW);
    assert.equal(result.consultationRecommended, false);
  });

  test("an undecided garment is a clarification, not a rejection", () => {
    const result = qualifyOrg({ garments: ["Not sure yet"], quantity_exact: 60 });
    assert.equal(result.outcome, QUALIFICATIONS.CLARIFICATION_REQUIRED);
    assert.ok(result.missing.some((item) => /which garments/i.test(item)));
  });

  test("design-only work needs neither garments nor a quantity", () => {
    const answers = { project_type: "merchandise", development_goal: "artwork_mockups", services: ["graphic_design"] };
    assert.equal(needsGarments(answers), false);
    assert.equal(needsQuantity(answers), false);
    const result = qualify(answers);
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.ok(!result.missing.some((item) => /garment|pieces/i.test(item)));
  });

  test("the anticipated future quantity stays optional", () => {
    const result = qualify({
      project_type: "sample_development",
      garments: ["Hoodies"],
      development_goal: "prototype",
    });
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.deepEqual(result.missing, []);
  });

  test("sample development keeps its garment and asks what to develop", () => {
    const result = qualify({ project_type: "sample_development", garments: ["Hoodies"] });
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.ok(result.missing.some((item) => /would like to develop/i.test(item)));
    assert.ok(!result.missing.some((item) => /garment/i.test(item)));
  });

  test("an early project is a consultation, not an exception", () => {
    assert.equal(qualify({ project_type: "guidance" }).outcome, QUALIFICATIONS.CONSULTATION_RECOMMENDED);
    assert.equal(qualifyOrg({ process_stage: "need_help", quantity_exact: 60 }).outcome, QUALIFICATIONS.CONSULTATION_RECOMMENDED);
  });

  test("several designs splitting the count below the minimum are reviewed", () => {
    const result = qualifyOrg({ quantity_exact: 30, services: ["screen_printing"], design_count: "many" });
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.match(result.reason, /per design/);
  });

  test("quote review and production authorization are separate", () => {
    assert.match(PRODUCTION_AUTHORIZATION_COPY, /Quote review only/);
    assert.match(PRODUCTION_AUTHORIZATION_COPY, /approved/);
    const ready = qualifyOrg({ quantity_exact: 60 });
    assert.equal(ready.outcome, QUALIFICATIONS.READY_FOR_QUOTE_REVIEW);
    assert.equal("status" in ready, false, "qualification never sets a production status");
  });
});

/* ---------------- what the client is told ---------------- */

describe("confirmation wording", () => {
  test("no outcome promises automatic booking or scheduling", () => {
    for (const outcome of Object.values(QUALIFICATIONS)) {
      const copy = nextStepCopy(outcome);
      assert.ok(copy.title && copy.body, outcome);
      assert.doesNotMatch(`${copy.title} ${copy.body}`, /booked|calendar|confirmed your|scheduled for/i, outcome);
    }
  });

  test("consultation wording promises a follow-up, not a booking", () => {
    const copy = nextStepCopy(QUALIFICATIONS.CONSULTATION_RECOMMENDED);
    assert.match(copy.body, /follow up with scheduling information/);
    assert.equal(nextStepFor(QUALIFICATIONS.CONSULTATION_RECOMMENDED), "consultation");
  });
});

/* ---------------- adaptive questions ---------------- */

describe("adaptive intake questions", () => {
  const draft = (overrides = {}) => ({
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
    ...overrides,
  });

  test("sample development asks for the garment but not a production quantity", () => {
    assert.equal(needsGarments({ project_type: "sample_development" }), true);
    assert.equal(needsQuantity({ project_type: "sample_development" }), false);
    assert.equal(validateChapter(0, draft({ project_type: "sample_development" })).garments !== undefined, true);
    assert.equal(validateChapter(0, draft({ project_type: "sample_development" })).quantity_band, undefined);
  });

  test("a reorder takes neither garments nor the production quantity question", () => {
    const errors = validateChapter(0, draft({ project_type: "reorder" }));
    assert.deepEqual(Object.keys(errors).sort(), ["quantity_band", "reorder_changes"]);
  });

  test("a below-guideline answer asks why, and an 11-piece org order must answer", () => {
    const base = draft({ project_type: "uniforms", audience: "organization", organization_name: "LHA", garments: ["Polos"], quantity_exact: "11" });
    assert.ok(validateChapter(0, base).low_volume_reason);
    assert.equal(validateChapter(0, { ...base, low_volume_reason: "small_org_order" }).low_volume_reason, undefined);
  });

  test("ticking a sample keeps the quantity the client already gave", () => {
    const before = draft({ project_type: "merchandise", quantity_band: "24-49", audience: "personal" });
    const after = applyChange(before, { sample_first: true }, {});
    assert.equal(after.quantity_band, "24-49");
    assert.equal(after.sample_first, true);
  });

  test("changing the pathway clears the answers it invalidates", () => {
    const reorder = applyChange(draft({ project_type: "uniforms", garments: ["Polos"], quantity_exact: "60" }), { project_type: "reorder" }, {});
    assert.deepEqual(reorder.garments, []);
    assert.equal(reorder.quantity_exact, "");
  });

  test("guideline helpers separate below from crossing", () => {
    const settings = { guideline_printing: 30 };
    const crossing = draft({ project_type: "uniforms", garments: ["Polos"], services: ["screen_printing"], quantity_band: "24-49" });
    assert.equal(isCrossingGuideline(crossing, settings), true);
    assert.equal(isBelowGuideline(crossing, settings), false);
    const below = draft({ project_type: "uniforms", garments: ["Polos"], services: ["screen_printing"], quantity_band: "12-23" });
    assert.equal(isBelowGuideline(below, settings), true);
  });
});

/* ---------------- saved drafts ---------------- */

describe("saved draft compatibility", () => {
  test("values the intake no longer offers are dropped", () => {
    const clean = sanitizeDraft({
      project_type: "uniforms",
      garments: ["Polos", "Wide-leg trousers"],
      services: ["printing", "dtf", "help_decide"],
      quantity_band: "1-11",
    });
    assert.deepEqual(clean.garments, ["Polos"]);
    assert.deepEqual(clean.services, ["printing", "help_decide"]);
    assert.equal(clean.quantity_band, "");
  });

  test("an older draft keeps what still means the same thing", () => {
    const clean = sanitizeDraft({
      project_type: "merchandise",
      garments: ["Hoodies & sweats"],
      quantity_exact: "36",
      services: ["embroidery"],
      development_goal: "prototype",
      name: "Jordan Ellis",
    });
    assert.deepEqual(clean.garments, ["Hoodies & sweats"]);
    assert.equal(clean.quantity_exact, "36");
    assert.deepEqual(clean.services, ["embroidery"]);
    assert.equal(clean.name, "Jordan Ellis");
  });

  test("hidden answers from an abandoned pathway are removed", () => {
    const clean = sanitizeDraft({
      project_type: "reorder",
      garments: ["Polos"],
      quantity_band: "24-49",
      services: ["embroidery"],
      development_goal: "prototype",
      reorder_reference: "ORA-2025-0042",
      reorder_changes: ["same"],
    });
    assert.deepEqual(clean.garments, []);
    assert.deepEqual(clean.services, []);
    assert.equal(clean.development_goal, "");
    assert.equal(clean.quantity_band, "24-49", "a reorder keeps its own quantity question");
    assert.deepEqual(clean.reorder_changes, ["same"]);
  });

  test("a design-only draft keeps its answers without garments", () => {
    const clean = sanitizeDraft({
      project_type: "merchandise",
      development_goal: "artwork_mockups",
      services: ["graphic_design"],
      garments: ["Hoodies"],
    });
    assert.deepEqual(clean.garments, []);
    assert.deepEqual(clean.services, ["graphic_design"]);
  });
});

/* ---------------- printing method and sample quantities ---------------- */

describe("printing without a method is the studio's call, not a screen-print minimum", () => {
  const PRINTING = { ...ORG, services: ["printing"] };

  test("15 pieces with an unchosen method asks for method review", () => {
    const result = qualify({ ...PRINTING, quantity_exact: 15 }, {});
    assert.equal(result.outcome, QUALIFICATIONS.METHOD_REVIEW_REQUIRED);
    assert.equal(result.guideline, "Printing method to be determined — screen 24 or DTF 12 pieces");
    assert.equal(result.missing.length, 0);
  });

  test("the same 15 pieces need no low-volume explanation", () => {
    const draft = { ...PRINTING, quantity_exact: "15", quantity_band: "", quantity_undecided: false };
    assert.equal(isBelowGuideline(draft, {}), false);
  });

  test("a quantity below both supported methods is an exception review", () => {
    const result = qualify({ ...PRINTING, quantity_exact: 11 }, {});
    assert.equal(result.outcome, QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW);
    assert.match(result.reason, /both supported printing methods/);
  });

  test("an undecided quantity is a missing detail, not a method review", () => {
    const result = qualify({ ...PRINTING, quantity_band: "still_determining" }, {});
    assert.equal(result.outcome, QUALIFICATIONS.CLARIFICATION_REQUIRED);
    assert.ok(result.missing.some((item) => /how many pieces/i.test(item)));
  });

  test("the recorded method stays undetermined until the studio chooses", () => {
    assert.equal(printingMethodFor({ services: ["printing"] }), "to_be_determined");
    assert.equal(printingMethodFor({ services: ["printing", "dtf_printing"] }), "dtf_printing");
    assert.equal(printingMethodFor({ services: ["screen_printing"] }), "screen_printing");
    assert.equal(printingMethodFor({ services: ["embroidery"] }), "");
  });
});

describe("samples and the production quantity that may follow are separate answers", () => {
  const SAMPLE_ORDER = {
    project_type: "merchandise",
    audience: "organization",
    organization_name: "Northline Coffee",
    garments: ["Hoodies"],
    services: ["screen_printing"],
    process_stage: "references",
    quantity_exact: 100,
    sample_first: true,
    development_goal: "decorated_sample",
  };

  test("one sample before a hundred-piece order is a clear development request", () => {
    const result = qualify({ ...SAMPLE_ORDER, sample_quantity: 1 }, {});
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.doesNotMatch(result.reason, /ambiguous/i);
    assert.equal(result.missing.length, 0);
  });

  test("an anticipated production quantity also settles the intent", () => {
    const result = qualify({ ...SAMPLE_ORDER, development_future_quantity: "100-249" }, {});
    assert.doesNotMatch(result.reason, /ambiguous/i);
  });

  test("a small personal order with no sample count stays flagged", () => {
    const result = qualify({ ...SAMPLE_ORDER, audience: "personal", services: [], quantity_exact: 5 }, {});
    assert.equal(result.outcome, QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY);
    assert.match(result.reason, /ambiguous/i);
    assert.equal(result.manualReviewRequired, true);
  });
});