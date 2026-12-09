// Intake rules shared by the browser (instant feedback) and the server function
// (the authority). Keep every limit here so the two can never disagree.

import { z } from "zod";
import {
  DECORATIONS,
  DEVELOPMENT_STAGES,
  FULFILMENT_OPTIONS,
  GARMENTS,
  INVOLVEMENT_OPTIONS,
  LEGACY_GARMENTS,
  MAX_QUANTITY,
  ORDER_TYPES,
  PROJECT_TYPES,
} from "./content";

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
  if (text.includes("@"))
    return EMAIL_RE.test(text) ? { kind: "email", value: text.toLowerCase() } : { kind: "", value: text };
  if (/^[+()\d\s.-]+$/.test(text)) {
    const digits = text.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15)
      return { kind: "phone", value: text.startsWith("+") ? `+${digits}` : digits };
  }
  return { kind: "", value: text };
}

const projectTypes = PROJECT_TYPES.map((t) => t.value);
const involvements = INVOLVEMENT_OPTIONS.map((o) => o.value);
const stages = DEVELOPMENT_STAGES.map((s) => s.value);
const orderTypes = ORDER_TYPES.map((o) => o.value);
const decorations = DECORATIONS.map((o) => o.value);
const fulfilments = FULFILMENT_OPTIONS.map((o) => o.value);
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

export const uploadedFileSchema = z.object({
  file_uri: z.string().min(3).max(500).regex(/^\S+$/, "Invalid file reference"),
  file_name: z.string().min(1).max(200),
  file_type: z.string().max(120),
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
});

export const intakeSubmissionSchema = z
  .object({
    idempotency_key: z.string().min(8).max(64),
    project_type: z.enum(projectTypes),
    // Optional on the wire only so a page loaded before this intake changed can still send;
    // the current page always asks.
    order_type: z.enum(orderTypes).optional(),
    organization_name: z.string().trim().max(160).optional().default(""),
    garments: z
      .array(z.enum([...GARMENTS, ...LEGACY_GARMENTS]))
      .min(1)
      .max(GARMENTS.length + LEGACY_GARMENTS.length),
    quantity_exact: z.number().int().min(1).max(MAX_QUANTITY).nullable().optional(),
    quantity_undecided: z.boolean().optional().default(false),
    quantity: z.string().max(40).optional(), // previous intake's range label
    decoration_methods: z.array(z.enum(decorations)).max(decorations.length).optional().default(["undecided"]),
    fulfilment_method: z.enum(fulfilments).optional().default("undecided"),
    requested_date: z
      .string()
      .max(10)
      .optional()
      .default("")
      .refine((value) => value === "" || parseDay(value) !== "", "Enter a real date"),
    development_stage: z.enum(stages),
    involvement: z.enum(involvements),
    details: z.string().max(MAX_DETAILS).optional().default(""),
    files: z.array(uploadedFileSchema).max(MAX_FILES).optional().default([]),
    name: z.string().trim().min(2).max(120),
    contact: z
      .string()
      .max(160)
      .refine((value) => parseContact(value).kind !== "", "Enter an email address or a phone number"),
    intake_seconds: z.number().int().min(0).max(86400),
    honeypot: z.string().max(0).optional().default(""),
    origin: z.string().max(200).optional().default(""),
  })
  .refine((data) => data.quantity_undecided || data.quantity_exact || data.quantity, {
    message: "Enter how many pieces, or choose Not sure yet",
    path: ["quantity_exact"],
  })
  .refine((data) => data.order_type !== "organization" || data.organization_name.length >= 2, {
    message: "Enter the organization or business name",
    path: ["organization_name"],
  })
  .refine((data) => data.decoration_methods.length > 0, {
    message: "Choose a decoration, or Not sure yet",
    path: ["decoration_methods"],
  });

/** Chapter-level checks for the browser. Returns { field: message }. */
export function validateChapter(index, draft) {
  const errors = {};
  if (index === 0) {
    if (!draft.project_type) errors.project_type = "Choose the closest fit.";
    if (!draft.order_type) errors.order_type = "Who is it for?";
    else if (draft.order_type === "organization" && draft.organization_name.trim().length < 2)
      errors.organization_name = "Enter the organization or business name.";
    if (!draft.garments.length) errors.garments = "Select at least one — “Not sure yet” is fine.";
    if (!draft.quantity_undecided && !parseQuantity(draft.quantity_exact))
      errors.quantity = String(draft.quantity_exact ?? "").trim()
        ? `Enter a whole number from 1 to ${MAX_QUANTITY.toLocaleString("en-US")}.`
        : "Enter how many pieces, or choose “Not sure yet”.";
    if (!draft.development_stage) errors.development_stage = "Where is the project today?";
  }
  if (index === 1) {
    if (!draft.decoration_methods.length) errors.decoration_methods = "Choose at least one — “Not sure yet” is fine.";
    if (!draft.involvement) errors.involvement = "Choose how involved you'd like ORA to be.";
    if (!draft.fulfilment_method) errors.fulfilment_method = "Shipping, pickup, or not sure yet?";
    if (draft.requested_date && !parseDay(draft.requested_date)) errors.requested_date = "Enter a real date.";
    else if (draft.requested_date && draft.requested_date < localToday())
      errors.requested_date = "Choose today or a later date.";
    if (draft.details.length > MAX_DETAILS) errors.details = `Keep details under ${MAX_DETAILS} characters.`;
  }
  if (index === 2) {
    if (draft.name.trim().length < 2) errors.name = "Enter your name.";
    if (parseContact(draft.contact).kind === "")
      errors.contact = draft.contact.trim()
        ? "That doesn't look like an email or phone number."
        : "Enter an email or phone number.";
  }
  return errors;
}
