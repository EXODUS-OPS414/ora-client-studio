import { campaignLabel } from "@/lib/campaign";
// Intake rules shared by the browser (instant feedback) and the server function
// (the authority). Keep every limit here so the two can never disagree.

import { z } from "zod";
import {
  AUDIENCES,
  AVENUES,
  DEADLINE_KINDS,
  DESIGN_COUNTS,
  DEVELOPMENT_GOALS,
  EVALUATIONS,
  FULFILMENT_OPTIONS,
  GARMENTS,
  GUIDELINE_DEFAULTS,
  LEGACY_GARMENTS,
  LEGACY_PROCESS_STAGES,
  LEGACY_PROJECT_TYPES,
  LOW_VOLUME_REASONS,
  MAX_QUANTITY,
  PROCESS_STAGES,
  PROJECT_TYPES,
  PROJECT_TYPE_UNSURE,
  QUANTITY_BANDS,
  REORDER_CHANGES,
  SERVICES,
  avenueOf,
  servicesForAvenue,
} from "./content";
import {
  needsGarments,
  needsQuantity,
  piecesFor,
  printingMethodPending,
  quantityStatus,
  resolveGuidelines,
} from "./qualification";
import { suggestedServices } from "./services";

export const MAX_FILES = 6;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_DETAILS = 2000;
export const MIN_HUMAN_SECONDS = 6;

// Accepted uploads: MIME type → extensions. SVG is deliberately excluded (it can carry script).
export const ACCEPTED_UPLOADS = {
  "image/png": ["png"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/webp": ["webp"],
  "application/pdf": ["pdf"],
  "application/postscript": ["eps", "ai", "ps"],
  "application/illustrator": ["ai"],
  "image/vnd.adobe.photoshop": ["psd"],
  "application/octet-stream": ["ai", "eps", "psd"], // some browsers send no specific type for design files
  "": ["ai", "eps", "psd"],
};
export const ACCEPT_ATTRIBUTE = ".png,.jpg,.jpeg,.webp,.pdf,.ai,.eps,.psd";

export const fileExtension = (name) => {
  const match = /\.([a-z0-9]{1,5})$/i.exec(String(name || ""));
  return match ? match[1].toLowerCase() : "";
};

/** Returns an error message, or "" when the file may be uploaded. */
export function checkUploadCandidate({ name, type, size }) {
  const allowed = ACCEPTED_UPLOADS[type ?? ""];
  const ext = fileExtension(name);
  if (!allowed || !allowed.includes(ext)) return `${name} isn't a supported format.`;
  if (size > MAX_FILE_BYTES) return `${name} is larger than 15MB.`;
  if (size === 0) return `${name} is empty.`;
  return "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "Email or phone" → { kind, value } with kind "email" | "phone" | "". */
export function parseContact(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return { kind: "", value: "" };
  if (text.includes("@")) return EMAIL_RE.test(text) ? { kind: "email", value: text.toLowerCase() } : { kind: "", value: text };
  if (/^[+()\d\s.-]+$/.test(text)) {
    const digits = text.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15)
      return { kind: "phone", value: text.startsWith("+") ? `+${digits}` : digits };
  }
  return { kind: "", value: text };
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" as a real calendar day, or "" when it isn't one. */
export function parseDay(value) {
  const text = String(value ?? "").trim();
  if (!DAY_RE.test(text)) return "";
  const date = new Date(`${text}T12:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text ? "" : text;
}

/** Today on this device as "YYYY-MM-DD". */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole pieces from what was typed, or 0 when it isn't a usable count. */
export function parseQuantity(value) {
  const text = String(value ?? "").replace(/[,\s]/g, "");
  if (!/^\d{1,6}$/.test(text)) return 0;
  const n = Number(text);
  return n >= 1 && n <= MAX_QUANTITY ? n : 0;
}

const values = (list) => list.map((item) => item.value);

const projectTypeValues = [...values(PROJECT_TYPES), PROJECT_TYPE_UNSURE.value, ...LEGACY_PROJECT_TYPES];
const garmentValues = [...GARMENTS, ...LEGACY_GARMENTS];
const bandValues = values(QUANTITY_BANDS);
const processStageValues = [...values(PROCESS_STAGES), ...LEGACY_PROCESS_STAGES];

/* ------------------------------------------------------------------ */
/* Which questions apply                                               */
/* ------------------------------------------------------------------ */

/** Audience already implied by the project type, so we never ask twice. */
export const inferredAudience = (projectType) =>
  ({ uniforms: "organization", brand_development: "brand" })[projectType] ?? "";

export const audienceIsAsked = (projectType) =>
  !inferredAudience(projectType) && projectType !== "reorder" && projectType !== "";

export const effectiveAudience = (draft) => draft.audience || inferredAudience(draft.project_type);

/** Organization or brand name is captured in Chapter I when asked there, else in Chapter III. */
export const orgNameChapter = (draft) =>
  audienceIsAsked(draft.project_type) && ["organization", "brand"].includes(effectiveAudience(draft)) ? 0 : 2;

export const asksOrganizationName = (draft) => ["organization", "brand"].includes(effectiveAudience(draft));

// Garment development and sample requests still ask for the garment type (with "Not sure yet"
// allowed); only design-only work skips it. Both rules live in qualification.js so the browser,
// the server and the submission schema can never disagree.
export const asksGarments = (draft) => needsGarments(draft);

export const asksQuantity = (draft) => needsQuantity(draft);

/** The custom door: the garment is developed before it is produced. */
export const isCustomPath = (draft) => avenueOf(draft.project_type) === "custom";

// The custom path always asks the development brief; the branded path only when a sample or an
// original garment is involved. Each avenue is asked its own questions and never the other's.
export const asksDevelopment = (draft) =>
  isCustomPath(draft) ||
  draft.sample_first === true ||
  ["sample_before_production", "original_garment"].includes(draft.low_volume_reason);

/** Services are recorded for every production project… */
export const appliesServices = (draft) =>
  ["uniforms", "merchandise", "brand_development", "custom_garment"].includes(draft.project_type);

/** …but only the branded path asks the client to choose them: there the decoration is the choice. */
export const asksServices = (draft) => appliesServices(draft) && !isCustomPath(draft);

/** Separate designs or placements is a decoration question: branded work only. */
export const asksDesignCount = (draft) =>
  asksServices(draft) && asksGarments(draft) && (draft.garments ?? []).some((garment) => garment !== "Not sure yet");

export const asksStage = (draft) =>
  ["uniforms", "merchandise", "brand_development", "custom_garment"].includes(draft.project_type);

/**
 * "Just an idea." carries no detail of its own, so the client either writes the idea out or shows
 * it with a reference — one or the other, never both. Shipping or pickup is deliberately not asked
 * here: it is settled with the studio once a quote is accepted, and asking at intake only adds a
 * question nobody can answer yet.
 */
export const MIN_IDEA_CHARS = 20;
export const asksIdeaDescription = (draft) => draft.process_stage === "idea";

/** The draft's quantity answer in the shape the qualification engine reads. */
const draftQuantity = (draft) => ({
  quantity_exact: parseQuantity(draft.quantity_exact) || undefined,
  quantity_band: draft.quantity_band,
});

/** The band's lower bound, for labels. Never used on its own to decide a minimum. */
export const draftPieces = (draft) => piecesFor(draftQuantity(draft));

/**
 * The guideline that applies to the draft, from the studio's settings (defaults on first load).
 * Screen printing and DTF are separate; a generic "printing" answer keeps the screen minimum
 * until the studio confirms the method.
 */
export function draftGuideline(draft, settings) {
  const guidelines = resolveGuidelines(settings);
  const services = draft.services ?? [];
  const garments = draft.garments ?? [];
  const candidates = [];
  if (services.includes("screen_printing")) candidates.push(guidelines.printing);
  if (services.includes("dtf_printing")) candidates.push(guidelines.dtf);
  // An unchosen printing method is never treated as screen printing: the lowest supported minimum
  // decides whether the low-volume question is worth asking.
  if (printingMethodPending(draft)) candidates.push(Math.min(guidelines.printing, guidelines.dtf));
  if (services.includes("embroidery")) candidates.push(guidelines.embroidery);
  if (garments.some((g) => /outerwear|jacket|coat/i.test(g))) candidates.push(guidelines.outerwear);
  if (draft.project_type === "custom_garment" || services.includes("custom_development")) return null;
  if (draft.project_type === "reorder") return null;
  if (!candidates.length) return GUIDELINE_DEFAULTS.embroidery; // the published 12-piece starting point
  return Math.max(...candidates);
}

/** True when the whole quantity range sits below the guideline, so we ask why. */
export const isBelowGuideline = (draft, settings) =>
  quantityStatus(draftQuantity(draft), draftGuideline(draft, settings)) === "below";

/** True when the range straddles the guideline: the exact count decides, and is never assumed. */
export const isCrossingGuideline = (draft, settings) =>
  quantityStatus(draftQuantity(draft), draftGuideline(draft, settings)) === "crosses";

/* ------------------------------------------------------------------ */
/* Answer changes: clear what no longer applies                        */
/* ------------------------------------------------------------------ */

const PATHWAY_FIELDS = {
  low_volume_reason: "",
  design_count: "",
  services: [],
  process_stage: "",
  development_goal: "",
  development_evaluate: [],
  development_future_quantity: "",
  sample_quantity: "",
  reorder_reference: "",
  reorder_prior_email: "",
  reorder_changes: [],
  fulfilment_method: "",
  sample_first: false,
};

/**
 * Applies an answer change and clears everything the change invalidates, so a hidden or
 * contradictory answer can never be submitted.
 */
export function applyChange(prev, patch, settings) {
  const next = { ...prev, ...patch };

  // Changing the avenue changes every question after it, so the answers are cleared with it. A patch
  // that sets both (the "still figuring it out" door) keeps the type it was given.
  if ("avenue" in patch && patch.avenue !== prev.avenue && !("project_type" in patch)) {
    Object.assign(next, PATHWAY_FIELDS);
    Object.assign(next, {
      project_type: "",
      garments: [],
      garment_note: "",
      quantity_band: "",
      quantity_exact: "",
      quantity_undecided: false,
      services: [],
      services_auto: [],
      sample_first: false,
    });
  }

  if ("project_type" in patch && patch.project_type !== prev.project_type) {
    Object.assign(next, PATHWAY_FIELDS);
    // Sample and development requests keep their garments and quantity: they still describe the
    // piece being developed. Only guidance and reorder take neither.
    if (["guidance", "reorder"].includes(patch.project_type)) {
      Object.assign(next, { garments: [], garment_note: "", quantity_band: "", quantity_exact: "", quantity_undecided: false });
    }
    // A name captured for one audience doesn't carry to another that asks its own.
    if (inferredAudience(patch.project_type) !== inferredAudience(prev.project_type) && !audienceIsAsked(patch.project_type)) {
      next.organization_name = "";
    }
    // Services suggested for the previous project type are withdrawn with it; anything the client
    // chose themselves stays. The new type's suggestions take their place, pre-selected and editable.
    if (!appliesServices(next)) {
      next.services = [];
      next.services_auto = [];
    } else {
      const withdrawn = new Set(prev.services_auto ?? []);
      const kept = (prev.services ?? []).filter((value) => !withdrawn.has(value));
      const auto = suggestedServices(next);
      next.services = [...new Set([...kept, ...auto])];
      next.services_auto = auto;
    }
  }

  if ("audience" in patch && patch.audience !== prev.audience && !["organization", "brand"].includes(patch.audience)) {
    next.organization_name = "";
  }

  if (["quantity_band", "quantity_exact", "quantity_undecided", "sample_first"].some((key) => key in patch)) {
    if (next.low_volume_reason && !isBelowGuideline(next, settings)) next.low_volume_reason = "";
  }

  if ("garments" in patch && !(patch.garments ?? []).length) {
    next.design_count = "";
    next.garment_note = "";
  }

  if ("deadline_kind" in patch && patch.deadline_kind !== "fixed_date") {
    next.requested_date = "";
    next.deadline_is_event = false;
  }

  return next;
}

/** Multi-select services where "the entire process" and "help me decide" stand alone. */
export function toggleService(list, value) {
  const exclusive = value === "full_process" || value === "help_decide";
  if (exclusive) return list.includes(value) ? [] : [value];
  const without = list.filter((item) => item !== "full_process" && item !== "help_decide");
  return without.includes(value) ? without.filter((item) => item !== value) : [...without, value];
}

/* ------------------------------------------------------------------ */
/* Submission                                                          */
/* ------------------------------------------------------------------ */

export const uploadedFileSchema = z.object({
  file_uri: z.string().min(3).max(500).regex(/^\S+$/, "Invalid file reference"),
  file_name: z.string().min(1).max(200),
  file_type: z.string().max(120),
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
});

const optionalText = (max) => z.string().trim().max(max).optional().default("");
const list = (items, max) => z.array(z.enum(items)).max(max).optional().default([]);

export const intakeSubmissionSchema = z
  .object({
    idempotency_key: z.string().min(8).max(64),
    campaign: z.string().optional().transform(campaignLabel),
    project_type: z.enum(projectTypeValues),
    // "" is a real answer: some pathways infer the audience, or never ask for one.
    audience: z.enum([...values(AUDIENCES), ""]).optional().default(""),
    organization_name: optionalText(160),
    garments: list(garmentValues, garmentValues.length).optional().default([]),
    garment_note: optionalText(200),
    // "" is a real answer: development and design work are never asked for a production band.
    quantity_band: z.enum([...bandValues, ""]).optional().default(""),
    quantity_exact: z.number().int().min(1).max(MAX_QUANTITY).nullable().optional(),
    quantity_undecided: z.boolean().optional().default(false),
    quantity: z.string().max(40).optional(), // the previous intake's range label
    sample_first: z.boolean().optional().default(false),
    low_volume_reason: z.enum([...values(LOW_VOLUME_REASONS), ""]).optional().default(""),
    design_count: z.enum([...values(DESIGN_COUNTS), ""]).optional().default(""),
    services: list(values(SERVICES), SERVICES.length),
    process_stage: z.enum([...processStageValues, ""]).optional().default(""),
    development_goal: z.enum([...values(DEVELOPMENT_GOALS), ""]).optional().default(""),
    development_evaluate: list(values(EVALUATIONS), EVALUATIONS.length),
    development_future_quantity: z.enum([...bandValues, ""]).optional().default(""),
    // How many samples the client asked for — separate from the production quantity above.
    sample_quantity: z.number().int().min(1).max(MAX_QUANTITY).nullable().optional(),
    reorder_reference: optionalText(60),
    reorder_prior_email: optionalText(160),
    reorder_changes: list(values(REORDER_CHANGES), REORDER_CHANGES.length),
    deadline_kind: z.enum([...values(DEADLINE_KINDS), ""]).optional().default(""),
    deadline_is_event: z.boolean().optional().default(false),
    requested_date: z
      .string()
      .max(10)
      .optional()
      .default("")
      .refine((value) => value === "" || parseDay(value) !== "", "Enter a real date"),
    fulfilment_method: z.enum([...values(FULFILMENT_OPTIONS), ""]).optional().default("undecided"),
    // Kept for records and screens that already speak this vocabulary.
    involvement: z.enum(["decided", "guided", "ora_led"]).optional().default("guided"),
    decoration_methods: z.array(z.enum(["embroidery", "printing", "custom_development", "undecided"])).max(4).optional().default([]),
    details: z.string().max(MAX_DETAILS).optional().default(""),
    files: z.array(uploadedFileSchema).max(MAX_FILES).optional().default([]),
    name: z.string().trim().min(2).max(120),
    email: z.string().max(160).optional().default(""),
    phone: z.string().max(40).optional().default(""),
    preferred_contact: z.enum(["email", "phone"]).optional().default("email"),
    contact: z.string().max(160).optional().default(""), // the previous intake's single field
    intake_seconds: z.number().int().min(0).max(86400),
    honeypot: z.string().max(0).optional().default(""),
    origin: z.string().max(200).optional().default(""),
  })
  .refine((data) => parseContact(data.email || data.contact).kind !== "", {
    message: "Enter an email address so the studio can reply",
    path: ["email"],
  })
  .refine((data) => data.preferred_contact !== "phone" || parseContact(data.phone).kind === "phone", {
    message: "Add a phone number, or choose email",
    path: ["phone"],
  })
  // A production request needs some quantity signal; development and design work do not.
  .refine(
    (data) =>
      !needsQuantity(data) ||
      Boolean(data.quantity_band || data.quantity_exact || data.quantity_undecided || data.quantity),
    { message: "Choose a quantity, or tell us it's still being determined", path: ["quantity_band"] },
  )
  // Garments are only required where they matter; "Not sure yet" counts as an answer.
  .refine((data) => !needsGarments(data) || data.garments.length > 0, {
    message: "Choose at least one garment — “Not sure yet” is fine",
    path: ["garments"],
  })
  // Carry the same destination through the submission guard and notification handler.
  .transform((data) => ({ ...data, contact: data.email || data.contact }));

/** Chapter-level checks for the browser. Returns { field: message }. */
export function validateChapter(index, draft, settings) {
  const errors = {};
  if (index === 0) {
    if (!draft.project_type) {
      if (!draft.avenue) errors.avenue = "Choose where to start.";
      else errors.project_type = "Choose the closest fit.";
    } else if (draft.project_type === "reorder") {
      if (!(draft.reorder_changes ?? []).length) errors.reorder_changes = "Tell us what, if anything, is changing.";
      if (!draft.quantity_band && !parseQuantity(draft.quantity_exact) && !draft.quantity_undecided)
        errors.quantity_band = "Choose a quantity, or “Still determining”.";
    } else if (draft.project_type === "guidance") {
      // Nothing else is needed: the studio will ask in conversation.
    } else {
      if (audienceIsAsked(draft.project_type) && !draft.audience) errors.audience = "Who is this for?";
      if (orgNameChapter(draft) === 0 && effectiveAudience(draft) === "organization" && draft.organization_name.trim().length < 2)
        errors.organization_name = "Enter the organization or business name.";
      if (asksGarments(draft) && !draft.garments.length) errors.garments = "Select at least one — “Not sure yet” is fine.";
      if (asksQuantity(draft) && !draft.sample_first) {
        const typed = String(draft.quantity_exact ?? "").trim();
        if (!draft.quantity_band && !draft.quantity_undecided && !parseQuantity(typed))
          errors.quantity_band = typed
            ? `Enter a whole number from 1 to ${MAX_QUANTITY.toLocaleString("en-US")}.`
            : "Choose a quantity, or “Still determining”.";
      }
      if (asksDevelopment(draft) && String(draft.sample_quantity ?? "").trim() && !parseQuantity(draft.sample_quantity))
        errors.sample_quantity = `Enter a whole number from 1 to ${MAX_QUANTITY.toLocaleString("en-US")}, or leave it blank.`;
      if (isBelowGuideline(draft, settings) && !draft.low_volume_reason)
        errors.low_volume_reason = "Tell us a little more about this request.";
    }
  }

  if (index === 1) {
    if (asksDevelopment(draft) && !draft.development_goal) errors.development_goal = "What would you like to develop?";
    if (asksStage(draft) && !draft.process_stage) errors.process_stage = "Where are you in the process?";
    if (asksServices(draft) && !(draft.services ?? []).length) errors.services = "Choose at least one — “Help me decide” is fine.";
    if (!draft.deadline_kind) errors.deadline_kind = "Choose your timeline.";
    if (draft.deadline_kind === "fixed_date") {
      if (!draft.requested_date) errors.requested_date = "Choose the date you need it by.";
      else if (!parseDay(draft.requested_date)) errors.requested_date = "Enter a real date.";
      else if (draft.requested_date < localToday()) errors.requested_date = "Choose today or a later date.";
    }
    // An idea is carried either way: written out, or shown with a reference. Never both.
    if ((asksIdeaDescription(draft) || draft.project_type === "guidance") && draft.details.trim().length < MIN_IDEA_CHARS && !(draft.files ?? []).length)
      errors.details = "Write at least 20 characters or add a reference below.";
    if (draft.details.length > MAX_DETAILS) errors.details = `Keep details under ${MAX_DETAILS} characters.`;
  }

  if (index === 2) {
    if (draft.name.trim().length < 2) errors.name = "Enter your name.";

    if (orgNameChapter(draft) === 2 && effectiveAudience(draft) === "organization" && draft.organization_name.trim().length < 2)
      errors.organization_name = "Enter the organization or business name.";
    if (parseContact(draft.email).kind !== "email")
      errors.email = draft.email.trim() ? "That doesn't look like an email address." : "Enter your email address.";
    if (draft.phone.trim() && parseContact(draft.phone).kind !== "phone")
      errors.phone = "That doesn't look like a phone number.";
    if (draft.preferred_contact === "phone" && parseContact(draft.phone).kind !== "phone")
      errors.phone = "Add a phone number so the studio can call you.";
  }
  return errors;
}

/* ------------------------------------------------------------------ */
/* Saved drafts                                                        */
/* ------------------------------------------------------------------ */

const oneOf = (value, allowed, fallback = "") => (allowed.includes(value) ? value : fallback);

/**
 * Makes a draft restored from this device safe to keep using: values the current intake no longer
 * offers are dropped, and answers belonging to a pathway the client has since left are removed so
 * they can never be submitted hidden.
 */
export function sanitizeDraft(input) {
  const clean = { ...input };
  clean.project_type = oneOf(clean.project_type, projectTypeValues);
  // The avenue follows the chosen project type, so a restored draft never asks it a second time.
  clean.avenue = avenueOf(clean.project_type) || oneOf(clean.avenue, values(AVENUES));
  clean.audience = oneOf(clean.audience, [...values(AUDIENCES), ""]);
  clean.quantity_band = oneOf(clean.quantity_band, [...bandValues, ""]);
  clean.low_volume_reason = oneOf(clean.low_volume_reason, [...values(LOW_VOLUME_REASONS), ""]);
  clean.design_count = oneOf(clean.design_count, [...values(DESIGN_COUNTS), ""]);
  // A retired answer is cleared rather than kept, so the client answers the stage as it is now
  // instead of continuing with a choice the page no longer shows.
  clean.process_stage = oneOf(clean.process_stage, [...values(PROCESS_STAGES), ""]);
  clean.development_goal = oneOf(clean.development_goal, [...values(DEVELOPMENT_GOALS), ""]);
  clean.development_future_quantity = oneOf(clean.development_future_quantity, [...bandValues, ""]);
  clean.deadline_kind = oneOf(clean.deadline_kind, [...values(DEADLINE_KINDS), ""]);
  clean.fulfilment_method = oneOf(clean.fulfilment_method, [...values(FULFILMENT_OPTIONS), ""]);
  clean.preferred_contact = clean.preferred_contact === "phone" ? "phone" : "email";
  clean.sample_first = clean.sample_first === true;
  clean.sample_quantity = String(clean.sample_quantity ?? "").replace(/[^\d]/g, "").slice(0, 5);

  const listOf = (value, allowed) => (Array.isArray(value) ? value.filter((item) => allowed.includes(item)) : []);
  clean.garments = listOf(clean.garments, garmentValues);
  clean.services = listOf(clean.services, values(SERVICES));
  // Which of those the intake suggested: only a value still chosen can be withdrawn later.
  clean.services_auto = listOf(clean.services_auto, values(SERVICES)).filter((value) => clean.services.includes(value));
  clean.reorder_changes = listOf(clean.reorder_changes, values(REORDER_CHANGES));
  clean.development_evaluate = listOf(clean.development_evaluate, values(EVALUATIONS));
  clean.files = Array.isArray(clean.files) ? clean.files.filter((file) => file?.file_uri) : [];

  // Answers that no longer apply to the chosen pathway are dropped, never silently submitted.
  if (!asksGarments(clean)) {
    clean.garments = [];
    clean.garment_note = "";
    clean.design_count = "";
  }
  if (!asksQuantity(clean)) {
    clean.quantity_band = "";
    clean.quantity_exact = "";
    clean.quantity_undecided = false;
  }
  if (!appliesServices(clean)) {
    clean.services = [];
    clean.services_auto = [];
  } else {
    // A service this avenue doesn't offer is dropped, never submitted from a hidden tile.
    const offerable = servicesForAvenue(clean.avenue).map((service) => service.value);
    clean.services = clean.services.filter((value) => offerable.includes(value));
    clean.services_auto = clean.services_auto.filter((value) => offerable.includes(value));
  }
  if (!asksDevelopment(clean)) {
    clean.development_goal = "";
    clean.development_evaluate = [];
    clean.development_future_quantity = "";
    clean.sample_quantity = "";
  }
  if (clean.project_type !== "reorder") {
    clean.reorder_reference = "";
    clean.reorder_prior_email = "";
    clean.reorder_changes = [];
  }
  if (clean.deadline_kind !== "fixed_date") {
    clean.requested_date = "";
    clean.deadline_is_event = false;
  }
  return clean;
}