// Shared intake vocabulary — used by the homepage stage, the intake flow,
// the project brief and the studio dashboard so wording never drifts.

export const PURPOSES = [
  { value: "uniforms", label: "Uniforms and team apparel", note: "Staff, schools, churches, workwear" },
  { value: "merchandise", label: "Merchandise and event apparel", note: "Events, launches, fundraising" },
  { value: "brand_development", label: "Apparel brand development", note: "Original garments, development, production" },
  { value: "creative_design", label: "Creative design", note: "Artwork, mockups, creative direction" },
  { value: "reorder", label: "Reorder a previous project", note: "Retrieve an approved specification" },
  { value: "guidance", label: "I have an idea and need guidance", note: "Start with a conversation" },
  { value: "other", label: "Something else", note: "Tell us what you have in mind" },
];

export const INVOLVEMENT = [
  { value: "decided", label: "I know what I want." },
  { value: "guided", label: "I have a vision. Guide me." },
  { value: "ora_led", label: "I'd like ORA to take the lead." },
];

export const GARMENT_CATEGORIES = [
  "T-shirts",
  "Polos",
  "Hoodies and sweats",
  "Woven shirts",
  "Outerwear",
  "Workwear",
  "Bottoms",
  "Headwear",
  "Bags and accessories",
  "Full custom garment",
  "Not sure yet",
];

export const QUANTITY_RANGES = [
  "20–24 pieces",
  "25–49 pieces",
  "50–99 pieces",
  "100–249 pieces",
  "250–499 pieces",
  "500+ pieces",
  "Not sure yet",
];

export const BUDGET_RANGES = [
  "Under $1,000",
  "$1,000–$2,500",
  "$2,500–$5,000",
  "$5,000–$10,000",
  "$10,000+",
  "Recommend something for me",
  "Prefer not to say",
];

export const ARTWORK_STATUS = [
  "I have production-ready artwork",
  "I have a logo, but it needs preparation",
  "I have references and inspiration",
  "I need creative assistance",
];

export const DATE_FLEXIBILITY = ["Fixed date", "Flexible by a few weeks", "I'm flexible"];

export const WORK_ENVIRONMENTS = [
  "Indoor, climate controlled",
  "Indoor, active work",
  "Outdoor, all weather",
  "Food service",
  "Clinical or clean room",
  "Not sure yet",
];

export const DEVELOPMENT_STAGES = [
  "Idea or sketch",
  "Tech pack in progress",
  "Sampling",
  "Ready for production",
  "Not sure yet",
];

export const CREATIVE_DELIVERABLES = [
  "Logo refinement",
  "Artwork for decoration",
  "Mockups",
  "Technical specification",
  "Creative direction",
  "Not sure yet",
];

export const PREFERRED_CONTACT = ["Email", "Phone", "Text message"];

export const STATUSES = [
  { value: "inquiry_received", label: "Inquiry received" },
  { value: "scope_review", label: "Scope review" },
  { value: "quote_issued", label: "Quote issued" },
  { value: "quote_accepted", label: "Quote accepted" },
  { value: "payment_satisfied", label: "Payment requirements satisfied" },
  { value: "creative_development", label: "Creative development" },
  { value: "client_approval", label: "Client approval" },
  { value: "production_authorized", label: "Production authorized" },
  { value: "production", label: "Production" },
  { value: "quality_inspection", label: "Quality inspection" },
  { value: "delivery", label: "Delivery" },
  { value: "completed", label: "Completion" },
  { value: "on_hold", label: "On hold" },
  { value: "cancelled", label: "Cancelled" },
];

export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.value, s.label]));
export const PURPOSE_LABEL = Object.fromEntries(PURPOSES.map((p) => [p.value, p.label]));
export const INVOLVEMENT_LABEL = Object.fromEntries(INVOLVEMENT.map((i) => [i.value, i.label]));

// Client-facing lifecycle (internal statuses map onto these milestones).
export const CLIENT_MILESTONES = [
  { key: "received", label: "Inquiry received", statuses: ["inquiry_received"] },
  { key: "scope", label: "Scope review", statuses: ["scope_review"] },
  { key: "quote", label: "Quote", statuses: ["quote_issued", "quote_accepted", "payment_satisfied"] },
  { key: "creative", label: "Creative development", statuses: ["creative_development", "client_approval"] },
  { key: "production", label: "Production", statuses: ["production_authorized", "production", "quality_inspection"] },
  { key: "delivery", label: "Delivery", statuses: ["delivery", "completed"] },
];

export const ACCEPTED_FILE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "application/postscript",
  "application/illustrator",
  "image/vnd.adobe.photoshop",
];

export const MAX_FILE_MB = 15;
export const MAX_FILES = 6;