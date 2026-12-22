// Deterministic project qualification, shared by the intake (instant feedback) and the
// server (the authority). No AI calls, no side effects: the same answers always produce the
// same recommendation, and every recommendation explains itself.
//
// Qualification is advice to the studio. It never rejects, prices or approves anything, and it
// never changes the project's production status.
//
// RESOLUTION ORDER (first match wins, so the reason always names the strongest signal):
//   1. Reorder            — an approved specification already exists; the studio retrieves it.
//   2. Development        — samples, prototypes, original garments, creative work.
//   3. Personal one-off below the guideline — not a production order.
//   4. Printing with no method chosen — the studio confirms the method. The screen minimum is
//                           never applied as though screen printing had been selected; exception
//                           review only when every supported method sits above the quantity.
//   5. Below the guideline — the studio reviews the exception.
//   6. A range that crosses the guideline — the exact count is needed; never assumed.
//   7. Several designs splitting the count below the guideline.
//   8. Supplier-dependent minimum (custom manufacturing) — the studio must confirm it.
//   9. Consultation — the client is still shaping the project.
//  10. Missing detail — the studio needs specifics before pricing.
//  11. Ready for quote review.
//
// Two different questions, deliberately kept apart:
//   - Quote review readiness (this file): are the answers specific enough to price?
//   - Production authorization (the workflow's own approvals): approved artwork, a confirmed
//     quantity and satisfied payment. Missing artwork never blocks quote readiness, and an
//     unknown answer is a clarification, never "outside scope".

import {
  DESIGN_COUNTS,
  DEVELOPMENT_GOAL_LABEL,
  GUIDELINE_DEFAULTS,
  LOW_VOLUME_LABEL,
  PROCESS_STAGE_LABEL,
  QUANTITY_BANDS,
  QUANTITY_BAND_LABEL,
  SERVICE_LABEL,
} from "./content";

export const QUALIFICATIONS = {
  READY_FOR_QUOTE_REVIEW: "ready_for_quote_review",
  CLARIFICATION_REQUIRED: "clarification_required",
  CONSULTATION_RECOMMENDED: "consultation_recommended",
  DEVELOPMENT_OPPORTUNITY: "development_opportunity",
  METHOD_REVIEW_REQUIRED: "method_review_required",
  REORDER_REVIEW: "reorder_review",
  STUDIO_EXCEPTION_REVIEW: "studio_exception_review",
  OUTSIDE_STANDARD_SCOPE: "outside_standard_scope",
};

export const QUALIFICATION_LABEL = {
  [QUALIFICATIONS.READY_FOR_QUOTE_REVIEW]: "Ready for quote review",
  [QUALIFICATIONS.CLARIFICATION_REQUIRED]: "Clarification required",
  [QUALIFICATIONS.CONSULTATION_RECOMMENDED]: "Consultation recommended",
  [QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY]: "Development opportunity",
  [QUALIFICATIONS.METHOD_REVIEW_REQUIRED]: "Printing method review",
  [QUALIFICATIONS.REORDER_REVIEW]: "Reorder review",
  [QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW]: "Studio exception review",
  [QUALIFICATIONS.OUTSIDE_STANDARD_SCOPE]: "Outside standard scope",
};

export const QUALIFICATION_ORDER = Object.keys(QUALIFICATION_LABEL);
export const QUALIFICATION_VALUES = Object.values(QUALIFICATIONS);

/** Customer-facing next step per recommendation. Internal labels never reach the client. */
export const NEXT_STEP_BY_OUTCOME = {
  [QUALIFICATIONS.READY_FOR_QUOTE_REVIEW]: "production",
  [QUALIFICATIONS.CLARIFICATION_REQUIRED]: "production",
  [QUALIFICATIONS.CONSULTATION_RECOMMENDED]: "consultation",
  [QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY]: "development",
  [QUALIFICATIONS.METHOD_REVIEW_REQUIRED]: "method",
  [QUALIFICATIONS.REORDER_REVIEW]: "reorder",
  [QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW]: "exception",
  [QUALIFICATIONS.OUTSIDE_STANDARD_SCOPE]: "exception",
};

// Wording rules for these strings: promise only what exists today. No automatic scheduling, no
// calendar invitation, no automatic quote — the studio follows up by hand.
export const NEXT_STEP_COPY = {
  production: {
    title: "Your project is with the studio.",
    body: "We'll review your requirements and follow up regarding garment options, production and pricing.",
  },
  development: {
    title: "Your development request is with the studio.",
    body: "We'll review your concept and recommend the appropriate development and sampling process.",
  },
  method: {
    title: "Your project is with the studio.",
    body: "We'll confirm the most suitable printing method for your quantity, then follow up on pricing.",
  },
  consultation: {
    title: "Your project would benefit from a conversation with our studio.",
    body: "We'll follow up with scheduling information.",
  },
  reorder: {
    title: "We've received your reorder request.",
    body: "We'll review your previous specifications and confirm current availability and pricing.",
  },
  exception: {
    title: "Your request is with our studio for individual review.",
    body: "We'll follow up regarding feasibility and the appropriate next steps.",
  },
};

export const nextStepFor = (outcome) => NEXT_STEP_BY_OUTCOME[outcome] ?? "production";
export const nextStepCopy = (outcome) => NEXT_STEP_COPY[nextStepFor(outcome)];

/** Shown beside the recommendation so the two readiness questions are never confused. */
export const PRODUCTION_AUTHORIZATION_COPY =
  "Quote review only. Production is authorized separately, once artwork is approved, the quantity is confirmed and payment is satisfied.";

/* ------------------------------------------------------------------ */
/* Guidelines                                                          */
/* ------------------------------------------------------------------ */

const wholeNumber = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
};

/** The studio's production guidelines, from StudioSetting with the published defaults. */
export function resolveGuidelines(settings = {}) {
  return {
    embroidery: wholeNumber(settings?.guideline_embroidery, GUIDELINE_DEFAULTS.embroidery),
    printing: wholeNumber(settings?.guideline_printing, GUIDELINE_DEFAULTS.printing),
    dtf: wholeNumber(settings?.guideline_dtf, GUIDELINE_DEFAULTS.dtf),
    outerwear: wholeNumber(settings?.guideline_outerwear, GUIDELINE_DEFAULTS.outerwear),
    sample: wholeNumber(settings?.guideline_sample, GUIDELINE_DEFAULTS.sample),
    design: wholeNumber(settings?.guideline_design, GUIDELINE_DEFAULTS.design),
  };
}

const OUTERWEAR = /outerwear|jacket|coat/i;

/**
 * The quantity answer as a range: { min, max } (max null = open-ended), or null when the client
 * hasn't decided. An exact count is a range of one. A band is never collapsed to a single number:
 * comparing only its lower bound would assume the customer meets the minimum.
 */
export function bandRange(answers = {}) {
  const exact = Number(answers.quantity_exact);
  if (Number.isInteger(exact) && exact >= 1) return { min: exact, max: exact };
  const band = QUANTITY_BANDS.find((b) => b.value === answers.quantity_band);
  if (!band || band.min === null) return null;
  return { min: band.min, max: band.max };
}

/** The band's lower bound, for labels and records. Never used to decide a minimum. */
export function piecesFor(answers = {}) {
  return bandRange(answers)?.min ?? null;
}

export const designsFor = (answers = {}) =>
  DESIGN_COUNTS.find((d) => d.value === answers.design_count)?.pieces ?? null;

export const isDevelopment = (answers = {}) =>
  answers.project_type === "sample_development" ||
  answers.sample_first === true ||
  Boolean(answers.development_goal) ||
  answers.low_volume_reason === "sample_before_production" ||
  answers.low_volume_reason === "original_garment" ||
  (answers.services ?? []).includes("sample_development") ||
  // Custom development on a custom-garment order is manufacturing, not a development request:
  // its minimum is supplier-dependent, so it is reviewed as an exception instead.
  ((answers.services ?? []).includes("custom_development") && answers.project_type !== "custom_garment");

/** Design-only work: no garment is being produced, so garment questions are irrelevant. */
export const isDesignOnly = (answers = {}) =>
  answers.development_goal === "artwork_mockups" || answers.project_type === "creative_design";

/** Garment development and sample requests still capture the garment type when it is known. */
export const needsGarments = (answers = {}) =>
  answers.project_type !== "guidance" && answers.project_type !== "reorder" && !isDesignOnly(answers);

export const needsFulfilment = (answers = {}) =>
  !isDevelopment(answers) && answers.project_type !== "reorder" && answers.project_type !== "guidance";

// The custom path develops the garment before it is produced, and asks for the anticipated
// production quantity inside its own development questions. It is never asked for a production
// band up front, so a custom request can be sent without one.
const CUSTOM_PATH_TYPES = ["brand_development", "custom_garment", "sample_development"];

export const needsQuantity = (answers = {}) =>
  !CUSTOM_PATH_TYPES.includes(answers.project_type) &&
  answers.project_type !== "guidance" &&
  !isDesignOnly(answers);

/** Printing asked for without choosing screen or DTF: the method is the studio's to confirm. */
export const printingMethodPending = (answers = {}) => {
  const services = answers.services ?? [];
  return services.includes("printing") && !services.includes("screen_printing") && !services.includes("dtf_printing");
};

/** The printing method recorded for the studio: a chosen one, or "to_be_determined". */
export function printingMethodFor(answers = {}) {
  const services = answers.services ?? [];
  if (services.includes("screen_printing")) return "screen_printing";
  if (services.includes("dtf_printing")) return "dtf_printing";
  return printingMethodPending(answers) ? "to_be_determined" : "";
}

export const PRINTING_METHOD_LABEL = {
  screen_printing: "Screen printing",
  dtf_printing: "DTF printing",
  to_be_determined: "To be determined by the studio",
};

/** Every guideline that could apply, each tagged with the kind of rule it is. */
function guidelineEntries(answers = {}, guidelines = resolveGuidelines()) {
  const services = answers.services ?? [];
  const garments = answers.garments ?? [];
  const entries = [];

  if (services.includes("screen_printing"))
    entries.push({ kind: "decoration", pieces: guidelines.printing, label: `Screen printing — ${guidelines.printing} pieces` });
  if (services.includes("dtf_printing"))
    entries.push({ kind: "decoration", pieces: guidelines.dtf, label: `DTF printing — ${guidelines.dtf} pieces` });
  // An unchosen printing method is recorded as undetermined: the screen minimum is never applied
  // as though screen printing had been selected, and the client is never asked to choose one.
  if (printingMethodPending(answers))
    entries.push({
      kind: "pending",
      pieces: null,
      label: `Printing method to be determined — screen ${guidelines.printing} or DTF ${guidelines.dtf} pieces`,
    });
  if (services.includes("embroidery"))
    entries.push({ kind: "decoration", pieces: guidelines.embroidery, label: `Embroidery — ${guidelines.embroidery} pieces` });
  if (services.includes("custom_development") || answers.project_type === "custom_garment")
    entries.push({ kind: "manufacturing", pieces: null, label: "Custom garment manufacturing — supplier-dependent" });
  if (garments.some((g) => OUTERWEAR.test(g)))
    entries.push({ kind: "garment", pieces: guidelines.outerwear, label: `Premium outerwear — ${guidelines.outerwear} pieces, subject to review` });

  if (answers.project_type === "reorder") entries.push({ kind: "reorder", pieces: null, label: "Existing client replenishment — studio review" });
  if (isDevelopment(answers)) entries.push({ kind: "development", pieces: guidelines.sample, label: "Sample development — individual pieces eligible" });
  if (isDesignOnly(answers)) entries.push({ kind: "design", pieces: guidelines.design, label: "Creative design — no garment minimum" });
  return entries;
}

/** The strictest guideline that applies to the pieces themselves (no development or design rules). */
export function productionGuideline(answers = {}, guidelines = resolveGuidelines()) {
  const numeric = guidelineEntries(answers, guidelines).filter(
    (entry) => typeof entry.pieces === "number" && entry.kind !== "development" && entry.kind !== "design",
  );
  return numeric.length ? Math.max(...numeric.map((entry) => entry.pieces)) : null;
}

/**
 * The guideline that applies: the strictest numeric minimum among the methods asked for, or null
 * when it cannot be stated as one number (an unchosen printing method, or supplier-dependent work).
 *
 * Screen printing and DTF are separate minimums. A generic "printing" answer records the method as
 * to be determined and recommends studio method review; it never assumes the cheaper DTF route and
 * never applies the screen minimum as though screen printing had been chosen.
 */
export function applicableGuideline(answers = {}, guidelines = resolveGuidelines()) {
  const entries = guidelineEntries(answers, guidelines);
  const numeric = entries.filter((entry) => typeof entry.pieces === "number");
  const supplierDependent = entries.some((entry) => entry.kind === "manufacturing");
  const pending = entries.some((entry) => entry.kind === "pending");
  const strictest = numeric.reduce((a, b) => (b.pieces > a.pieces ? b : a), numeric[0]);

  if (!entries.length) return { pieces: null, label: "Awaiting decoration method", pending: false, supplierDependent: false };
  return {
    pieces: supplierDependent || pending ? null : strictest ? strictest.pieces : null,
    // The strictest applicable rule is the one the studio reads first; a pending method outranks it.
    label: pending ? entries.find((entry) => entry.kind === "pending").label : strictest ? strictest.label : entries[0].label,
    pending,
    supplierDependent,
  };
}

/**
 * Where the quantity answer sits against the guideline:
 *   "meets"    — the whole range is at or above it,
 *   "below"    — the whole range is under it,
 *   "crosses"  — the range straddles it, so the exact count decides: never assumed,
 *   "unknown"  — no quantity, no guideline, or "still determining".
 */
export function quantityStatus(answers = {}, guideline = null) {
  const range = bandRange(answers);
  if (range === null || typeof guideline !== "number") return "unknown";
  if (range.max !== null && range.max < guideline) return "below";
  if (range.min < guideline) return "crosses";
  return "meets";
}

/* ------------------------------------------------------------------ */
/* Qualification                                                       */
/* ------------------------------------------------------------------ */

const result = ({ outcome, reason, missing = [], nextAction, guideline, consultation = false, manual = false }) => ({
  outcome,
  reason,
  missing,
  nextAction,
  guideline,
  consultationRecommended: consultation,
  manualReviewRequired: manual,
});

const serviceNames = (answers) =>
  (answers.services ?? [])
    .filter((s) => s !== "full_process" && s !== "help_decide")
    .map((s) => SERVICE_LABEL[s] ?? s)
    .join(", ");

/** What is still missing before the studio can price this project. */
export function missingFor(answers = {}, guidelines = resolveGuidelines()) {
  const missing = [];
  const services = answers.services ?? [];
  const concrete = services.filter((s) => s !== "help_decide" && s !== "full_process");
  const guide = applicableGuideline(answers, guidelines);

  if (needsGarments(answers)) {
    const named = (answers.garments ?? []).filter((g) => g !== "Not sure yet");
    if (!named.length) missing.push("Which garments you're considering");
  }
  if (needsQuantity(answers)) {
    const status = quantityStatus(answers, guide.pieces);
    // A guideline that can't be stated as one number (an unchosen printing method) is not a missing
    // quantity: only a client who hasn't answered at all is asked how many pieces.
    if (bandRange(answers) === null) missing.push("How many pieces you're planning");
    if (status === "crosses")
      missing.push(`The exact quantity — the range straddles the ${guide.pieces}-piece minimum`);
  }
  if (!isDevelopment(answers) && !concrete.length) missing.push("Which services you'd like ORA to handle");
  if (answers.project_type === "reorder" && !(answers.reorder_changes ?? []).length)
    missing.push("What, if anything, is changing from the previous order");
  return missing;
}

/**
 * Does the purpose of a low-quantity request remain unclear?
 *
 * A stated sample count, an anticipated production quantity or an evaluation focus settles the
 * intent: "one sample before producing 100" is a development request, not a production order, and
 * is never flagged just because both quantities exist. Only a quantity below the guideline, with
 * none of those answers, leaves the studio guessing whether the client wants a sample or is trying
 * to clear the minimum.
 */
function developmentAmbiguity(answers, guidelines) {
  if (!answers.development_goal) return "The purpose of the sample hasn't been stated";
  const range = bandRange(answers);
  const sampleQuantity = Number(answers.sample_quantity) || null;
  if (sampleQuantity || answers.development_future_quantity || (answers.development_evaluate ?? []).length) return "";
  if (answers.sample_first !== true || range === null) return "";
  const pieces = productionGuideline(answers, guidelines) ?? guidelines.embroidery;
  if (range.max !== null && range.max >= pieces) return "";
  return "A sample is requested on a quantity below the guideline, and it isn't clear whether this is development or an attempt to clear the minimum";
}

export function qualify(answers = {}, settings = {}) {
  const guidelines = resolveGuidelines(settings);
  const guide = applicableGuideline(answers, guidelines);
  const range = bandRange(answers);
  const pieces = range?.min ?? null;
  const designs = designsFor(answers);
  const status = quantityStatus(answers, guide.pieces);
  const development = isDevelopment(answers);
  const reasonLabel = LOW_VOLUME_LABEL[answers.low_volume_reason] ?? "";
  const belowGuideline = status === "below";
  const crossing = status === "crosses";
  const perDesign = pieces !== null && designs ? Math.floor(pieces / designs) : null;
  const splitBelow = perDesign !== null && typeof guide.pieces === "number" && perDesign < guide.pieces;
  const quantityText = range === null ? "An undecided quantity" : range.max === null || range.max === range.min ? `${range.min} pieces` : `${range.min}–${range.max} pieces`;

  // 1. Reorder — the approved specification already exists.
  if (answers.project_type === "reorder") {
    const missing = [];
    if (!(answers.reorder_changes ?? []).length) missing.push("What, if anything, is changing");
    return result({
      outcome: QUALIFICATIONS.REORDER_REVIEW,
      reason: `The client is continuing a previous project${answers.reorder_reference ? ` (${answers.reorder_reference})` : " and may not have the reference"}.`,
      missing,
      nextAction: "Retrieve the previous project, confirm availability and current pricing",
      guideline: "Existing client replenishment — studio review",
      manual: true,
    });
  }

  // 2. Development — samples, prototypes, original garments, creative work.
  if (development) {
    const missing = [];
    if (!answers.development_goal) missing.push("What they would like to develop");
    const ambiguity = developmentAmbiguity(answers, guidelines);
    if (ambiguity && !missing.length) missing.push("Whether this is development work or a production order");
    const goal = DEVELOPMENT_GOAL_LABEL[answers.development_goal] ?? "Sample or product development";
    return result({
      outcome: QUALIFICATIONS.DEVELOPMENT_OPPORTUNITY,
      reason: `The request needs development work before production: ${goal.toLowerCase()}${reasonLabel ? ` (${reasonLabel.replace(/\.$/, "").toLowerCase()})` : ""}.${ambiguity ? ` Ambiguous: ${ambiguity.toLowerCase()} — the studio should confirm the intent.` : ""}`,
      missing,
      nextAction: ambiguity
        ? "Confirm whether this is development or production before scoping or quoting"
        : "Scope the development work and recommend a sampling path",
      guideline: guide.label,
      consultation: !answers.development_goal || ["collection", "need_help"].includes(answers.development_goal),
      manual: true,
    });
  }

  // 3. A personal one-off below the guideline is not a quote-ready production request.
  const personal = answers.audience === "personal" || answers.low_volume_reason === "personal_one_time";
  if (personal && belowGuideline) {
    return result({
      outcome: QUALIFICATIONS.OUTSIDE_STANDARD_SCOPE,
      reason: `A personal, one-time request of ${quantityText} is below the ${guide.pieces}-piece guideline for ${guide.label.toLowerCase()}.`,
      nextAction: "Reply with the production guidelines, and offer development services if production is planned",
      guideline: guide.label,
      manual: true,
    });
  }

  // 4. Printing with no method chosen: the studio confirms the method. The screen minimum is never
  //    applied as though screen printing had been selected; exception review only when every
  //    supported method's guideline sits above the whole quantity.
  if (guide.pending && !guide.supplierDependent && range !== null) {
    const lowestSupported = Math.min(guidelines.printing, guidelines.dtf);
    const belowEveryMethod = range.max !== null && range.max < lowestSupported;
    if (belowEveryMethod) {
      return result({
        outcome: QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW,
        reason: `${quantityText} is below the guideline for both supported printing methods (screen ${guidelines.printing}, DTF ${guidelines.dtf}), so the method doesn't change the outcome.`,
        nextAction: "Review the exception and confirm feasibility before quoting",
        guideline: guide.label,
        manual: true,
      });
    }
    return result({
      outcome: QUALIFICATIONS.METHOD_REVIEW_REQUIRED,
      reason: `The client asked for printing without choosing a method. The studio's guidelines are screen ${guidelines.printing} or DTF ${guidelines.dtf} pieces, so the method is confirmed before quoting.`,
      nextAction: "Confirm the most suitable printing method before quoting",
      guideline: guide.label,
      manual: true,
    });
  }

  // 5. Below the guideline with a stated reason.
  if (belowGuideline) {
    return result({
      outcome: QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW,
      reason: `${quantityText} is below the ${guide.pieces}-piece guideline for ${guide.label.toLowerCase()}${reasonLabel ? `; client's note: ${reasonLabel.replace(/\.$/, "")}` : ""}.`,
      missing: designs === null && pieces < guide.pieces * 2 ? ["How many separate designs or placements"] : [],
      nextAction: "Review the exception and confirm feasibility before quoting",
      guideline: guide.label,
      manual: true,
    });
  }

  // 6. The range straddles the guideline: ask for the exact count, never assume it clears.
  if (crossing) {
    return result({
      outcome: QUALIFICATIONS.CLARIFICATION_REQUIRED,
      reason: `${quantityText} straddles the ${guide.pieces}-piece guideline for ${guide.label.toLowerCase()}, so the exact count decides whether it qualifies.`,
      missing: [`The exact quantity — the range straddles the ${guide.pieces}-piece minimum`],
      nextAction: "Confirm the exact quantity before deciding whether an exception applies",
      guideline: guide.label,
      manual: true,
    });
  }

  // 7. Several designs splitting the count below the guideline.
  if (splitBelow) {
    return result({
      outcome: QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW,
      reason: `${pieces} pieces across ${designs === 1 ? "one design" : `${designs}+ separate designs`} works out to about ${perDesign} per design, below the ${guide.pieces}-piece guideline for ${guide.label.toLowerCase()}.`,
      nextAction: "Confirm how the designs group before quoting production",
      guideline: guide.label,
      manual: true,
    });
  }

  // 8. A minimum only the studio can set (custom manufacturing).
  if (guide.pieces === null && !["guidance"].includes(answers.project_type) && range !== null) {
    return result({
      outcome: QUALIFICATIONS.STUDIO_EXCEPTION_REVIEW,
      reason: `The applicable guideline cannot be fixed in advance: ${guide.label.toLowerCase()}.`,
      nextAction: "Confirm supplier requirements and production setup before quoting",
      guideline: guide.label,
      manual: true,
    });
  }

  // 9. An early or undecided project needs a conversation, not a form.
  const consultation =
    answers.project_type === "guidance" ||
    answers.process_stage === "need_help" ||
    ((answers.services ?? []).includes("help_decide") && !serviceNames(answers));

  if (consultation) {
    return result({
      outcome: QUALIFICATIONS.CONSULTATION_RECOMMENDED,
      reason:
        answers.project_type === "guidance"
          ? "The client is still shaping the project and asked for guidance."
          : answers.process_stage === "need_help"
            ? `The client needs help deciding (${PROCESS_STAGE_LABEL[answers.process_stage]}).`
            : "The client asked the studio to recommend the approach.",
      missing: [],
      nextAction: "Arrange a short consultation and shape the brief together",
      guideline: guide.label,
      consultation: true,
    });
  }

  // 10. Specific detail missing.
  const missing = missingFor(answers, guidelines);
  if (missing.length) {
    return result({
      outcome: QUALIFICATIONS.CLARIFICATION_REQUIRED,
      reason: `The studio needs ${missing.length === 1 ? "one detail" : `${missing.length} details`} before pricing.`,
      missing,
      nextAction: "Ask the client for the missing details",
      guideline: guide.label,
      consultation: answers.process_stage === "idea",
    });
  }

  // 11. Clear enough to price.
  const band = QUANTITY_BAND_LABEL[answers.quantity_band] ?? (pieces ? `${pieces}` : "an exact quantity");
  return result({
    outcome: QUALIFICATIONS.READY_FOR_QUOTE_REVIEW,
    reason: `Quantity (${band}), garments and services are specific enough to price.`,
    missing: [],
    nextAction: "Prepare the quotation",
    guideline: guide.label,
  });
}

/** The internal brief the studio reads, built from the same answers the client gave. */
export function qualificationSummary(answers = {}) {
  const guide = applicableGuideline(answers);
  const pieces = piecesFor(answers);
  const designs = designsFor(answers);
  return {
    guideline: guide.label,
    pieces,
    designs,
    services: serviceNames(answers) || "Not yet specified",
  };
}