// Intake rules shared by the browser (instant feedback) and the server function
// (the authority). Keep every limit here so the two can never disagree.

import { z } from "zod";
import {
  AUDIENCES,
  DEADLINE_KINDS,
  DESIGN_COUNTS,
  DEVELOPMENT_GOALS,
  EVALUATIONS,
  FULFILMENT_OPTIONS,
  GARMENTS,
  GUIDELINE_DEFAULTS,
  LEGACY_GARMENTS,
  LEGACY_PROJECT_TYPES,
  LOW_VOLUME_REASONS,
  MAX_QUANTITY,
  PROCESS_STAGES,
  PROJECT_TYPES,
  PROJECT_TYPE_UNSURE,
  QUANTITY_BANDS,
  REORDER_CHANGES,
  SERVICES,
} from "./content";
import { isDevelopment, piecesFor, resolveGuidelines } from "./qualification";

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

export const asksGarments = (draft) =>
  draft.project_type !== "guidance" &&
  draft.project_type !== "reorder" &&
  draft.development_goal !== "artwork_mockups";

export const asksQuantity = (draft) =>
  draft.project_type !== "guidance" &&
  draft.project_type !== "reorder" &&
  draft.project_type !== "sample_development" &&
  draft.development_goal !== "artwork_mockups";

export const asksDevelopment = (draft) =>
  draft.project_type === "sample_development" ||
  draft.sample_first === true ||
  ["sample_before_production", "original_garment"].includes(draft.low_volume_reason);

export const asksServices = (draft) =>
  ["uniforms", "merchandise", "brand_development", "custom_garment"].includes(draft.project_type);

export const asksStage = (draft) =>
  ["uniforms", "merchandise", "brand_development", "custom_garment"].includes(draft.project_type);

export const asksFulfilment = (draft) =>
  ["uniforms", "merchandise", "brand_development", "custom_garment"].includes(draft.project_type);

/** Pieces implied by the quantity answer, or null. */
export const draftPieces = (draft) => piecesFor({ quantity_exact: parseQuantity(draft.quantity_exact), quantity_band: draft.quantity_band });

/** The guideline that applies to the draft, from the studio's settings (defaults on first load). */
export function draftGuideline(draft, settings) {
  const guidelines = resolveGuidelines(settings);
  const services = draft.services ?? [];
  const garments = draft.garments ?? [];
  const candidates = [];
  if (services.includes("printing")) candidates.push(guidelines.printing);
  if (services.includes("embroidery")) candidates.push(guidelines.embroidery);
  if (garments.some((g) => /outerwear|jacket|coat/i.test(g))) candidates.push(guidelines.outerwear);
  if (draft.project_type === "custom_garment" || services.includes("custom_development")) return null;
  if (draft.project_type === "reorder") return null;
  if (!candidates.length) return GUIDELINE_DEFAULTS.embroidery; // the published 12-piece starting point
  return Math.max(...candidates);
}

/** True when the quantity sits below the applicable guideline and we should ask why. */
export function isBelowGuideline(draft, settings) {
  const guideline = draftGuideline(draft, settings);
  const pieces = draftPieces(draft);
  return guideline !== null && pieces !== null && pieces < guideline;
}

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

  if ("project_type" in patch && patch.project_type !== prev.project_type) {
    Object.assign(next, PATHWAY_FIELDS);
    if (["guidance", "reorder", "sample_development"].includes(patch.project_type)) {
      Object.assign(next, { garments: [], garment_note: "", quantity_band: "", quantity_exact: "", quantity_undecided: false });
    }
    // A name captured for one audience doesn't carry to another that asks its own.
    if (inferredAudience(patch.project_type) !== inferredAudience(prev.project_type) && !audienceIsAsked(patch.project_type)) {
      next.organization_name = "";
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
    project_type: z.enum(projectTypeValues),
    audience: z.enum(values(AUDIENCES)).optional().default(""),
    organization_name: optionalText(160),
    garments: list(garmentValues, garmentValues.length).optional().default([]),
    garment_note: optionalText(200),
    quantity_band: z.enum(bandValues).optional().default(""),
    quantity_exact: z.number().int().min(1).max(MAX_QUANTITY).nullable().optional(),
    quantity_undecided: z.boolean().optional().default(false),
    quantity: z.string().max(40).optional(), // the previous intake's range label
    sample_first: z.boolean().optional().default(false),
    low_volume_reason: z.enum([...values(LOW_VOLUME_REASONS), ""]).optional().default(""),
    design_count: z.enum([...values(DESIGN_COUNTS), ""]).optional().default(""),
    services: list(values(SERVICES), SERVICES.length),
    process_stage: z.enum([...values(PROCESS_STAGES), ""]).optional().default(""),
    development_goal: z.enum([...values(DEVELOPMENT_GOALS), ""]).optional().default(""),
    development_evaluate: list(values(EVALUATIONS), EVALUATIONS.length),
    development_future_quantity: z.enum([...bandValues, ""]).optional().default(""),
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
  // A production request needs some quantity signal; a development request does not.
  .refine(
    (data) =>
      isDevelopment(data) ||
      data.project_type === "guidance" ||
      Boolean(data.quantity_band || data.quantity_exact || data.quantity_undecided || data.quantity),
    { message: "Choose a quantity, or tell us it's still being determined", path: ["quantity_band"] },
  )
  // Garments are only required where they matter.
  .refine(
    (data) =>
      data.project_type === "guidance" ||
      data.project_type === "reorder" ||
      data.development_goal === "artwork_mockups" ||
      data.garments.length > 0,
    { message: "Choose at least one garment — “Not sure yet” is fine", path: ["garments"] },
  );

/** Chapter-level checks for the browser. Returns { field: message }. */
export function validateChapter(index, draft, settings) {
  const errors = {};
  if (index === 0) {
    if (!draft.project_type) errors.project_type = "Choose the closest fit.";
    if (draft.project_type === "reorder") {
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
    if (asksFulfilment(draft) && !draft.fulfilment_method) errors.fulfilment_method = "Shipping, pickup, or still determining?";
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