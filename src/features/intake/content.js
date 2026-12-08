// Intake landing content: every word and option the experience shows.
// Copy edits happen here; option `value`s are what the server stores, so
// change a label freely but treat a value change as a data migration.

import { INVOLVEMENT } from "@/lib/intakeOptions";

export const HERO = {
  overline: "Ideation to creation",
  // The headline, set as Frame 06's staggered pair: lead lines, then the key line.
  hookLines: ["Every creation", "begins with"],
  hookLead: "Every creation begins with",
  hookEmphasis: "an idea.",
  values: ["Design", "Develop", "Source", "Produce"],
  subline: "Tell us what you envision. We'll guide you through the rest.",
  primaryCta: "Begin your project",
  secondaryCta: "Explore our studio",
  startCta: "Start a project",
  promise: "Three short chapters · About a minute · No budget required",
  signature: "The vision is yours. The process is ours.",
  credit: "Featuring Renrick Palmer",
};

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

export const GARMENTS = [
  "T-shirts",
  "Polos",
  "Hoodies & sweats",
  "Woven shirts",
  "Outerwear",
  "Workwear",
  "Bottoms",
  "Headwear",
  "Bags & accessories",
  "Full custom garment",
  "Not sure yet",
];

export const QUANTITIES = ["20–49", "50–99", "100–249", "250–499", "500+", "Not sure yet"];
export const QUANTITY_NOTE = "Pieces in total. Production minimums start at 20.";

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

export const DETAILS_PLACEHOLDER = "Colours, decoration, a date you're working toward — anything that helps.";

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
