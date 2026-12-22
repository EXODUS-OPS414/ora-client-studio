// Intake landing content: every word and option the experience shows.
// Copy edits happen here; option `value`s are what the server stores, so
// change a label freely but treat a value change as a data migration.

import { INVOLVEMENT } from "@/lib/intakeOptions";

export const HERO = {
  // The intake's headline. "Ideation to Creation." stays the signature of the public studio homepage.
  headlineLead: "The vision is yours.",
  headlineKey: "The process is ours.",
  service: "Apparel design, sourcing and production, guided by one studio from first idea to final delivery.",
  primaryCta: "Start a project",
  secondaryCta: "Explore our services",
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

/* ------------------------------------------------------------------ */
/* Who the project is for                                              */
/* ------------------------------------------------------------------ */

export const PROJECT_TYPES = [
  { value: "uniforms", label: "Uniforms & team apparel", note: "Staff, schools, churches and organizations" },
  { value: "merchandise", label: "Merchandise & events", note: "Events, launches, fundraising and promotional apparel" },
  { value: "brand_development", label: "A clothing brand or collection", note: "Apparel intended for retail or distribution" },
  { value: "custom_garment", label: "A custom garment", note: "An original garment developed to your specifications" },
  { value: "sample_development", label: "Design & sample development", note: "Creative direction, artwork, samples and prototypes" },
  { value: "reorder", label: "Reorder a previous project", note: "Continue with previously approved specifications" },
];

// The quiet alternative beneath the six tiles.
export const PROJECT_TYPE_UNSURE = {
  value: "guidance",
  label: "I'm still figuring it out",
  note: "Start with a conversation — we'll help you find the shape",
};

// Values the previous intake stored, still accepted from a page loaded before an update.
// Never offered as options.
export const LEGACY_PROJECT_TYPES = ["creative_design", "other"];

export const PROJECT_TYPE_LABEL = Object.fromEntries(
  [...PROJECT_TYPES, PROJECT_TYPE_UNSURE, { value: "creative_design", label: "Creative design" }, { value: "other", label: "Something else" }].map(
    (t) => [t.value, t.label],
  ),
);

/* ------------------------------------------------------------------ */
/* Two doors: the avenue decides which questions come next             */
/* ------------------------------------------------------------------ */

// The first question is the avenue, not the project type. Branded work starts from a garment we
// source and decorate; custom work starts from a garment we develop. Everything after it follows.
export const AVENUES = [
  { value: "branded", label: "Branded Apparel", note: "An existing garment, decorated with your branding." },
  { value: "custom", label: "Custom Apparel", note: "An original garment developed to your specifications." },
];

// Which project types each avenue offers, in the order they are shown.
export const AVENUE_PROJECT_TYPES = {
  branded: ["uniforms", "merchandise", "reorder"],
  custom: ["brand_development", "custom_garment", "sample_development"],
};

export const avenueProjectTypes = (avenue) =>
  (AVENUE_PROJECT_TYPES[avenue] ?? [])
    .map((value) => PROJECT_TYPES.find((type) => type.value === value))
    .filter(Boolean);

/** The avenue a stored project type belongs to, so a restored draft never asks it again. */
export const avenueOf = (projectType) =>
  Object.keys(AVENUE_PROJECT_TYPES).find((avenue) => AVENUE_PROJECT_TYPES[avenue].includes(projectType)) ?? "";

export const AUDIENCES = [
  { value: "organization", label: "Business or organization", note: "Company, school, church, non-profit" },
  { value: "brand", label: "Apparel brand", note: "Your own label or collection" },
  { value: "team", label: "Team or group", note: "A squad, club or crew" },
  { value: "personal", label: "Personal development project", note: "Your own idea, not a business order" },
  { value: "other", label: "Other", note: "Something else entirely" },
];
export const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.value, a.label]));

export const ORDER_TYPES = [
  { value: "individual", label: "Just me", note: "A single piece or a few, for yourself" },
  { value: "organization", label: "An organization or business", note: "Team, school, church, company" },
];

/* ------------------------------------------------------------------ */
/* Garments, quantity and production guidelines                        */
/* ------------------------------------------------------------------ */

// Stored as written on the project (garment_categories); a label change here is a data change.
export const GARMENTS = [
  "T-shirts",
  "Polos",
  "Hoodies",
  "Sweatshirts",
  "Quarter-zips",
  "Jackets & outerwear",
  "Joggers & pants",
  "Shorts",
  "Hats & headwear",
  "Uniforms",
  "Activewear",
  "Other",
  "Not sure yet",
];

// The garment question opens on six categories and reveals the rest on request. Stored values never
// change — only the words shown for them, so every existing record and mapping still reads.
export const GARMENT_PRIMARY = [
  "T-shirts",
  "Polos",
  "Hoodies",
  "Sweatshirts",
  "Quarter-zips",
  "Hats & headwear",
];

const GARMENT_LABELS = {
  "T-shirts": "T-Shirts",
  "Quarter-zips": "Quarter-Zips",
  "Hats & headwear": "Hats",
};

export const garmentLabel = (value) => GARMENT_LABELS[value] ?? value;

export const GARMENT_MORE = GARMENTS.filter(
  (garment) => garment !== "Not sure yet" && !GARMENT_PRIMARY.includes(garment),
);

// Garment labels the previous intake used. Still accepted from a page loaded before an update,
// so nobody's half-finished request is refused; never offered as options.
export const LEGACY_GARMENTS = [
  "Hoodies & sweats",
  "Woven shirts",
  "Outerwear",
  "Jackets",
  "Hats",
  "Workwear",
  "Bottoms",
  "Headwear",
  "Bags & accessories",
  "Full custom garment",
];

export const MAX_QUANTITY = 100000;

// A band is a range, never a number: `min`/`max` are what qualification compares, so a band that
// straddles a guideline asks for the exact count instead of assuming the customer meets it.
// `pieces` is the band's lower bound, kept for labels and records written before this change.
export const QUANTITY_BANDS = [
  { value: "12-23", label: "12–23", min: 12, max: 23, pieces: 12 },
  { value: "24-49", label: "24–49", min: 24, max: 49, pieces: 24 },
  { value: "50-99", label: "50–99", min: 50, max: 99, pieces: 50 },
  { value: "100-249", label: "100–249", min: 100, max: 249, pieces: 100 },
  { value: "250-499", label: "250–499", min: 250, max: 499, pieces: 250 },
  { value: "500+", label: "500+", min: 500, max: null, pieces: 500 },
  { value: "still_determining", label: "Still determining", min: null, max: null, pieces: null },
];
export const QUANTITY_BAND_LABEL = Object.fromEntries(QUANTITY_BANDS.map((b) => [b.value, b.label]));

export const PRODUCTION_GUIDELINE_NOTE =
  "Most production projects begin at 12 pieces. Minimums vary by garment and customization. Samples and prototypes are available through our development services.";

// Qualification guidelines the studio owns. Stored on StudioSetting; these are the defaults.
// Provisional numbers: the studio must confirm them against its real supplier minimums before
// they are relied on. DTF is separate from screen printing because their setups differ.
export const GUIDELINE_DEFAULTS = {
  embroidery: 12,
  printing: 24,
  dtf: 12,
  outerwear: 6,
  sample: 1,
  design: 0,
};

export const GUIDELINES = [
  { key: "embroidery", field: "guideline_embroidery", label: "Embroidery", note: "Standard embroidered decoration" },
  { key: "printing", field: "guideline_printing", label: "Screen printing", note: "Screen-print setup, per design" },
  { key: "dtf", field: "guideline_dtf", label: "DTF printing", note: "Direct-to-film, no screens" },
  { key: "outerwear", field: "guideline_outerwear", label: "Premium outerwear", note: "Jackets and outerwear, subject to review" },
  { key: "sample", field: "guideline_sample", label: "Sample development", note: "Individual pieces eligible" },
  { key: "design", field: "guideline_design", label: "Creative design", note: "No garment minimum" },
];

/** "12–23 pieces", "120 pieces" or "Not sure yet": the wording the studio, emails and the portal show. */
export function quantityLabel({ quantity_exact, quantity_undecided, quantity_band, quantity } = {}) {
  const band = QUANTITY_BAND_LABEL[quantity_band];
  if (band) return band === QUANTITY_BAND_LABEL.still_determining ? "Still determining" : `${band} pieces`;
  if (quantity_undecided) return "Not sure yet";
  const n = Number(quantity_exact);
  if (Number.isInteger(n) && n >= 1) return `${n.toLocaleString("en-US")} ${n === 1 ? "piece" : "pieces"}`;
  if (quantity) return String(quantity); // a range label from the previous intake
  return "";
}

/* ------------------------------------------------------------------ */
/* Low-quantity qualification                                          */
/* ------------------------------------------------------------------ */

export const LOW_VOLUME_REASONS = [
  { value: "sample_before_production", label: "I'm developing a sample before production." },
  { value: "original_garment", label: "I'm developing an original garment or collection." },
  { value: "replenishing", label: "I'm replenishing a previous ORA order." },
  { value: "small_org_order", label: "This is a small business or organizational order." },
  { value: "personal_one_time", label: "This is a personal or one-time order." },
  { value: "other", label: "Other." },
];
export const LOW_VOLUME_LABEL = Object.fromEntries(LOW_VOLUME_REASONS.map((r) => [r.value, r.label]));

export const SMALL_ORDER_COPY =
  "Our studio specializes in apparel development and production for brands, businesses and organizations. Standard production projects generally begin at 12 pieces. Individual samples are available for projects being developed for future production.";

/* ------------------------------------------------------------------ */
/* Chapter II — preferences                                            */
/* ------------------------------------------------------------------ */

export const PROCESS_STAGES = [
  { value: "idea", label: "Just an idea." },
  { value: "references", label: "I have references or inspiration." },
  { value: "artwork_ready", label: "I have artwork ready." },
  { value: "sample_or_prototype", label: "I have a sample or prototype." },
  { value: "complete_specs", label: "I have complete production specifications." },
];

// Retired: "I need help deciding" described the same thing as an idea with nothing on paper, and
// choosing "Help me decide" among the services already says it. Still accepted from a saved draft,
// and still labelled on the records that carry it.
export const LEGACY_PROCESS_STAGES = ["need_help"];

export const PROCESS_STAGE_LABEL = Object.fromEntries(
  [...PROCESS_STAGES, { value: "need_help", label: "I need help deciding." }].map((s) => [s.value, s.label]),
);

export const SERVICES = [
  { value: "creative_direction", label: "Creative direction", note: "Direction, concepts and art direction" },
  { value: "graphic_design", label: "Graphic design & artwork", note: "Logos, artwork and mockups" },
  { value: "garment_sourcing", label: "Garment sourcing", note: "Finding and vetting the right garments" },
  { value: "screen_printing", label: "Screen printing", note: "Per-colour screens, best at volume" },
  { value: "dtf_printing", label: "DTF printing", note: "Full-colour film transfer, lower minimums" },
  { value: "printing", label: "Printing — method not decided", note: "The studio recommends screen or DTF" },
  { value: "embroidery", label: "Embroidery", note: "Crests, names and embroidered marks" },
  { value: "custom_development", label: "Custom garment development", note: "Cut-and-sew from your spec" },
  { value: "sample_development", label: "Sample development", note: "Samples and prototypes before production" },
  { value: "production_management", label: "Production management", note: "Scheduling, quality and delivery" },
  { value: "full_process", label: "The entire process", note: "Design through delivery, handled by ORA" },
  { value: "help_decide", label: "Help me decide", note: "We'll recommend what the project needs" },
];
export const SERVICE_LABEL = Object.fromEntries(SERVICES.map((s) => [s.value, s.label]));

// What each avenue can actually buy. Branded work is never offered garment development, and custom
// work is never offered sourcing an existing garment: both would be a promise we can't keep.
// Everything else is shared, so neither list is a longer version of the other.
export const AVENUE_SERVICES = {
  branded: [
    "creative_direction",
    "graphic_design",
    "garment_sourcing",
    "screen_printing",
    "dtf_printing",
    "printing",
    "embroidery",
    "production_management",
    "full_process",
    "help_decide",
  ],
  custom: [
    "creative_direction",
    "graphic_design",
    "custom_development",
    "sample_development",
    "printing",
    "embroidery",
    "production_management",
    "full_process",
    "help_decide",
  ],
};

/** The services to offer for an avenue; every service while no avenue is chosen yet. */
export const servicesForAvenue = (avenue) =>
  avenue && AVENUE_SERVICES[avenue]
    ? SERVICES.filter((service) => AVENUE_SERVICES[avenue].includes(service.value))
    : SERVICES;

// The decoration vocabulary projects already store. Screen and DTF both record as "printing";
// which method was chosen stays readable in the services list.
export const DECORATION_FOR_SERVICE = {
  printing: "printing",
  screen_printing: "printing",
  dtf_printing: "printing",
  embroidery: "embroidery",
  custom_development: "custom_development",
};

export const DESIGN_COUNTS = [
  { value: "one", label: "One design", pieces: 1 },
  { value: "few", label: "2–3 designs", pieces: 2 },
  { value: "many", label: "4 or more", pieces: 4 },
  { value: "not_sure", label: "Not sure yet", pieces: null },
];
export const DESIGN_COUNT_LABEL = Object.fromEntries(DESIGN_COUNTS.map((d) => [d.value, d.label]));

export const DEADLINE_KINDS = [
  { value: "fixed_date", label: "I have a specific date." },
  { value: "flexible", label: "My timeline is flexible." },
  { value: "planning", label: "I'm still planning." },
];

/* ------------------------------------------------------------------ */
/* Development and reorder pathways                                    */
/* ------------------------------------------------------------------ */

export const DEVELOPMENT_GOALS = [
  { value: "decorated_sample", label: "A decorated sample" },
  { value: "original_garment", label: "An original garment" },
  { value: "prototype", label: "A prototype" },
  { value: "collection", label: "A collection" },
  { value: "fit_sample", label: "A fit or construction sample" },
  { value: "artwork_mockups", label: "Artwork or visual mockups" },
  { value: "need_help", label: "Help me determine the next step" },
];
export const DEVELOPMENT_GOAL_LABEL = Object.fromEntries(DEVELOPMENT_GOALS.map((g) => [g.value, g.label]));

export const EVALUATIONS = [
  { value: "garment_quality", label: "Garment quality" },
  { value: "fabric", label: "Fabric" },
  { value: "fit", label: "Fit" },
  { value: "construction", label: "Construction" },
  { value: "color", label: "Color" },
  { value: "decoration", label: "Printing or embroidery" },
  { value: "design", label: "Overall design" },
];
export const EVALUATION_LABEL = Object.fromEntries(EVALUATIONS.map((e) => [e.value, e.label]));

export const DEVELOPMENT_COPY = {
  eyebrow: "Developing something new?",
  body: "Our sample and development services help you refine your garment, design, fit and construction before committing to production. Development is a paid service tailored to the scope of your project.",
};

export const REORDER_CHANGES = [
  { value: "same", label: "Everything stays the same." },
  { value: "sizes", label: "Sizes or quantities are changing." },
  { value: "colors", label: "Garment colors are changing." },
  { value: "artwork", label: "Artwork or placement is changing." },
  { value: "new_style", label: "I need another garment style." },
  { value: "other", label: "Other." },
];
export const REORDER_CHANGE_LABEL = Object.fromEntries(REORDER_CHANGES.map((c) => [c.value, c.label]));

/* ------------------------------------------------------------------ */
/* Compatibility vocabulary (existing records and studio screens)      */
/* ------------------------------------------------------------------ */

// Decorations as the previous intake stored them. New submissions derive these from the
// chosen services so the studio's existing briefs keep reading correctly.
export const DECORATIONS = [
  { value: "embroidery", label: "Embroidery" },
  { value: "printing", label: "Printing" },
  { value: "custom_development", label: "Custom development" },
  { value: "undecided", label: "Not sure yet" },
];
export const DECORATION_LABEL = Object.fromEntries(DECORATIONS.map((d) => [d.value, d.label]));

export const FULFILMENT_OPTIONS = [
  { value: "shipping", label: "Shipping" },
  { value: "pickup", label: "Pickup" },
  { value: "undecided", label: "Still determining" },
];
export const FULFILMENT_LABEL = { shipping: "Shipping", pickup: "Pickup", undecided: "Still determining" };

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
export const INVOLVEMENT_OPTION_LABEL = Object.fromEntries(INVOLVEMENT_OPTIONS.map((o) => [o.value, o.label]));

export const UPLOAD_COPY = {
  label: "Logos, artwork, mockups or tech packs",
  hint: "Anything that shows what you have in mind. PNG, JPG, WEBP, PDF, AI, EPS or PSD — up to 15MB each, 6 files.",
  privacy: "Stored privately. Only the ORA studio can open them.",
};

export const DETAILS_PLACEHOLDER = "Colours, sizes, placement, the occasion — anything that helps.";

// "Just an idea." is the one answer that carries no detail of its own, so it is the one answer the
// client must write out. A reference is invited in the same breath, never required.
export const IDEA_DESCRIPTION = {
  label: "Describe the idea",
  hint: "A sentence or two is plenty — what it is, who it's for, and what it should feel like. Or skip this and add a reference below: one or the other is enough.",
  placeholder:
    "e.g. A heavyweight cream hoodie for our youth group, with a small chest mark and the ministry name across the back.",
  uploadCopy: {
    label: "References or inspiration",
    hint: "Screenshots, sketches, a photo of something close to it — anything that shows the direction. PNG, JPG, WEBP, PDF, AI, EPS or PSD — up to 15MB each, 6 files.",
    privacy: UPLOAD_COPY.privacy,
  },
};

export const CONNECT_COPY = {
  nameLabel: "Your name",
  emailLabel: "Email",
  emailHint: "Where the studio replies and where your project lives.",
  phoneLabel: "Phone",
  phoneHint: "Optional — useful if a call is quicker.",
  namePlaceholder: "First and last name",
  emailPlaceholder: "you@company.com",
  phonePlaceholder: "(980) 555-0123",
  phoneAssist: "Prefer to talk it through? Add your number and we'll call you.",
  consent:
    "Submitting a project request doesn't authorize production or payment. By sending, you agree ORA may contact you about this project.",
  submit: "Send Project Request",
  submitNote: "We'll review your project and follow up with the appropriate next steps.",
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