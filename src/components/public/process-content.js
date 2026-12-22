// The shared process copy, used by /process and linked from both service pages.
export const PROCESS_STEPS = [
  {
    num: "01",
    label: "Inquiry",
    owner: "You",
    body: "You send the idea, the quantity and the date you have in mind. This is a request, not an order.",
    next: "The studio reads it and checks it against how we work.",
  },
  {
    num: "02",
    label: "Scope review",
    owner: "Studio",
    body: "We look at quantity, decoration or construction, and timing, then recommend the next step. Nothing is charged or scheduled here.",
    next: "A written quote for an agreed scope, or a short list of what we still need from you.",
  },
  {
    num: "03",
    label: "Quote",
    owner: "Studio",
    body: "The quote covers the agreed scope in writing. It is an estimate until you accept it.",
    next: "Your acceptance, and any artwork or sample approval that applies.",
  },
  {
    num: "04",
    label: "Approval",
    owner: "You",
    body: "You accept the quote and the proof or sample. Production is only authorized once both are confirmed and the deposit is received.",
    next: "Production is scheduled.",
  },
  {
    num: "05",
    label: "Production",
    owner: "Studio",
    body: "Garments are sourced or developed, decoration or construction happens, and one studio stays accountable throughout.",
    next: "Inspection of the finished order.",
  },
  {
    num: "06",
    label: "Inspection and delivery",
    owner: "Both",
    body: "We inspect the finished order, then pack and deliver to the date confirmed with you.",
    next: "Completion, with a reference you can reorder from.",
  },
];

export const PROCESS_EXAMPLE = {
  title: "One polo, two paths",
  intro: "The same six steps, walked through with a single garment.",
  branded: {
    label: "Branded Apparel",
    lines: [
      "An organization needs 40 staff polos.",
      "We source an existing polo and confirm the embroidery placement and colour.",
      "You approve a proof, then we produce and inspect the order.",
    ],
  },
  custom: {
    label: "Custom Apparel",
    lines: [
      "A brand wants a heavier polo with a longer body.",
      "We develop the pattern, source the fabric and sample the fit.",
      "You approve the sample, then production is coordinated.",
    ],
  },
};