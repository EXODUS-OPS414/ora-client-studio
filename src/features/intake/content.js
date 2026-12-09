// Intake landing content: every word and option the experience shows.
// Copy edits happen here; option `value`s are what the server stores, so
// change a label freely but treat a value change as a data migration.

import { INVOLVEMENT } from "@/lib/intakeOptions";

export const HERO = {
  // The intake's headline. "Ideation to Creation." stays the signature of the public studio homepage.
  headlineLead: "The vision is yours.",
  headlineKey: "The process is ours.",
  service: "Apparel design, sourcing and production, guided by one studio from first idea to final delivery.",
  primaryCta: "Begin your project",
  secondaryCta: "Explore our studio",
  aboutLabel: "About us",
  startCta: "Start a project",
  credit: "Featuring Renrick Palmer",
};

// Frame 06's greeting and scripture (node 46:38), with "Merry" corrected. These are the defaults:
// the studio can change or switch off the note at runtime through studio settings (fields
// seasonal_note_enabled / _greeting / _reference / _verse), without rebuilding the page.
export const SEASONAL_NOTE = {
  enabled: true,
  greeting: "Merry Christmas and Happy New Year!",
  reference: "Luke 2:10",
  verse: "Do not be afraid. I bring you good news that will cause great joy for all the people.",
};

const text = (value, fallback) => (typeof value === "string" ? value.trim() : fallback);

/**
 * The note to show, from the four optional StudioSetting fields (editable in the Base44 data
 * dashboard). A field that has never been set falls back to the default above; a field set to
 * empty text stays empty. The page adds the quotation marks, so any typed around the verse are dropped.
 */
export function resolveSeasonalNote(settings) {
  const enabled =
    typeof settings?.seasonal_note_enabled === "boolean" ? settings.seasonal_note_enabled : SEASONAL_NOTE.enabled;
  // Switched off: send no text at all, so nothing of it reaches the page.
  if (!enabled) return { enabled: false, greeting: "", reference: "", verse: "" };
  return {
    enabled,
    greeting: text(settings?.seasonal_note_greeting, SEASONAL_NOTE.greeting),
    reference: text(settings?.seasonal_note_reference, SEASONAL_NOTE.reference),
    verse: text(settings?.seasonal_note_verse, SEASONAL_NOTE.verse).replace(/^["“”']+|["“”']+$/g, ""),
  };
}

// Frame 03's left brand panel and Frame 04's closing note.
export const INTAKE_PANEL = {
  kicker: "Your idea. Our process.",
  footer: "Ideation to creation",
  timing: "Designed for a 60–90 second intake",
};

// Where "Explore our studio" leads. /studio is currently the signed-in studio
// workspace, so until the public studio homepage is approved this points at
// the short studio section on the landing page itself.
export const EXPLORE_STUDIO_HREF = "#studio";

// About us will live on the public website at /explore#about. Until that page exists, it points to
// the "Inside ORA" section on this page, so the link never leads to a missing page.
export const ABOUT_HREF = "#studio";

export const CHAPTERS = [
  { key: "vision", numeral: "I", title: "Your Vision", summary: "What we're making" },
  { key: "preferences", numeral: "II", title: "Your Preferences", summary: "How we work together" },
  { key: "connect", numeral: "III", title: "Let's Connect", summary: "Where we reply" },
];

export const PROJECT_TYPES = [
  { value: "uniforms", label: "Uniforms & team apparel", note: "Staff, schools, churches, workwear" },
  { value: "merchandise", label: "Merchandise & events", note: "Launches, events, fundraising" },
  { value: "brand_development", label: "Apparel brand development", note: "Original garments, made to your spec" },
  { value: "creative_design", label: "Creative design", note: "Artwork, mockups, direction" },
  { value: "reorder", label: "Reorder a past project", note: "We'll retrieve the approved spec" },
  { value: "guidance", label: "Just an idea for now", note: "Start with a conversation" },
];

export const ORDER_TYPES = [
  { value: "individual", label: "Just me", note: "A single piece or a few, for yourself" },
  { value: "organization", label: "An organization or business", note: "Team, school, church, company" },
];

// Stored as written on the project (garment_categories); a label change here is a data change.
export const GARMENTS = [
  "Quarter-zips",
  "Polos",
  "Hoodies",
  "T-shirts",
  "Jackets",
  "Hats",
  "Uniforms",
  "Other",
  "Not sure yet",
];

// Garment labels the previous intake used. Still accepted from a page loaded before an update,
// so nobody's half-finished request is refused; never offered as options.
export const LEGACY_GARMENTS = [
  "Hoodies & sweats",
  "Woven shirts",
  "Outerwear",
  "Workwear",
  "Bottoms",
  "Headwear",
  "Bags & accessories",
  "Full custom garment",
];

// One tap fills the exact count; any other number can be typed. No minimum: a single piece is welcome.
export const QUANTITY_PRESETS = [1, 12, 25, 50, 100];
export const QUANTITY_NOTE = "Pieces in total. Single pieces are welcome.";
export const MAX_QUANTITY = 100000;

/** "1 piece", "11 pieces" or "Not sure yet": the wording the studio, emails and the portal show. */
export function quantityLabel({ quantity_exact, quantity_undecided } = {}) {
  if (quantity_undecided) return "Not sure yet";
  const n = Number(quantity_exact);
  if (!Number.isInteger(n) || n < 1) return "";
  return `${n.toLocaleString("en-US")} ${n === 1 ? "piece" : "pieces"}`;
}

export const DECORATIONS = [
  { value: "embroidery", label: "Embroidery" },
  { value: "printing", label: "Printing" },
  { value: "custom_development", label: "Custom development" },
  { value: "undecided", label: "Not sure yet" },
];

export const FULFILMENT_OPTIONS = [
  { value: "shipping", label: "Ship it to me" },
  { value: "pickup", label: "I'll pick it up" },
  { value: "undecided", label: "Not sure yet" },
];

export const DEVELOPMENT_STAGES = [
  { value: "Just an idea", note: "Nothing on paper yet" },
  { value: "References or sketches", note: "Inspiration, rough drawings" },
  { value: "Artwork ready", note: "Logo or artwork in hand" },
  { value: "Tech pack or samples", note: "Specs or a physical sample" },
  { value: "Ready for production", note: "Approved and good to go" },
];

export const INVOLVEMENT_OPTIONS = INVOLVEMENT.map((option) => ({
  ...option,
  note: {
    decided: "You have the spec. We refine and produce.",
    guided: "You bring the direction. We shape it with you.",
    ora_led: "Share the goal. We lead design through delivery.",
  }[option.value],
}));

export const UPLOAD_COPY = {
  label: "Artwork or mockups",
  hint: "Logos, sketches, references. PNG, JPG, WEBP, PDF, AI, EPS or PSD — up to 15MB each, 6 files.",
  privacy: "Stored privately. Only the ORA studio can open them.",
};

export const DETAILS_PLACEHOLDER = "Colours, sizes, placement, the occasion — anything that helps.";

export const CONNECT_COPY = {
  nameLabel: "Your name",
  contactLabel: "Email or phone",
  contactHint: "Whichever you prefer we reply on.",
  namePlaceholder: "First and last name",
  contactPlaceholder: "you@company.com  or  (980) 555-0123",
  consent: "By sending, you agree ORA may contact you about this project. We never share your details.",
  submit: "Send to the studio",
};

export const STUDIO_GLIMPSE = {
  eyebrow: "Inside ORA",
  title: "A creative and production partner for brands that expect more than apparel.",
  pillars: [
    { numeral: "01", title: "Design", body: "Creative direction, artwork and mockups shaped around your vision." },
    { numeral: "02", title: "Source", body: "Garments and materials matched to how they'll be worn." },
    { numeral: "03", title: "Produce", body: "Decoration and production overseen by one accountable studio." },
    { numeral: "04", title: "Deliver", body: "Inspected, packed and delivered to the date we confirm with you." },
  ],
};

export const PROJECT_TYPE_LABEL = Object.fromEntries(PROJECT_TYPES.map((t) => [t.value, t.label]));
export const INVOLVEMENT_OPTION_LABEL = Object.fromEntries(INVOLVEMENT_OPTIONS.map((o) => [o.value, o.label]));
export const ORDER_TYPE_LABEL = Object.fromEntries(ORDER_TYPES.map((o) => [o.value, o.label]));
export const DECORATION_LABEL = Object.fromEntries(DECORATIONS.map((o) => [o.value, o.label]));
export const FULFILMENT_LABEL = { shipping: "Shipping", pickup: "Pickup", undecided: "Not sure yet" };
