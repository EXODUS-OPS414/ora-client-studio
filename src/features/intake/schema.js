// Intake rules shared by the browser (instant feedback) and the server function
// (the authority). Keep every limit here so the two can never disagree.

import { z } from "zod";
import { DEVELOPMENT_STAGES, GARMENTS, INVOLVEMENT_OPTIONS, PROJECT_TYPES, QUANTITIES } from "./content";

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

export const uploadedFileSchema = z.object({
  file_uri: z.string().min(3).max(500).regex(/^\S+$/, "Invalid file reference"),
  file_name: z.string().min(1).max(200),
  file_type: z.string().max(120),
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
});

export const intakeSubmissionSchema = z.object({
  idempotency_key: z.string().min(8).max(64),
  project_type: z.enum(projectTypes),
  garments: z.array(z.enum(GARMENTS)).min(1).max(GARMENTS.length),
  quantity: z.enum(QUANTITIES),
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
});

/** Chapter-level checks for the browser. Returns { field: message }. */
export function validateChapter(index, draft) {
  const errors = {};
  if (index === 0) {
    if (!draft.project_type) errors.project_type = "Choose the closest fit.";
    if (!draft.garments.length) errors.garments = "Select at least one — “Not sure yet” is fine.";
    if (!draft.quantity) errors.quantity = "Choose an approximate quantity.";
    if (!draft.development_stage) errors.development_stage = "Where is the project today?";
  }
  if (index === 1) {
    if (!draft.involvement) errors.involvement = "Choose how involved you'd like ORA to be.";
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
