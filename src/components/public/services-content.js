// The long-form copy for both service detail pages. The layout is shared; only these words differ.
//
// Each page leads with what a visitor came to find out — the promise, the three facts that decide
// whether this is their path, and what happens after they send the brief — and only then reads on.
export const SERVICE_DETAIL = {
  branded: {
    promise: "An existing garment, decorated with your identity. The shorter path from idea to delivery.",
    facts: [
      { label: "Start from", value: "A garment you already know" },
      { label: "Most orders begin at", value: "12 pieces" },
      { label: "Before production", value: "A proof you approve" },
    ],
    sections: [
      {
        title: "Best fit",
        body: "Teams, staff uniforms, events and organizations that already know the piece they want. If a garment exists and needs your identity on it, this is the shorter path.",
      },
      {
        title: "How it works",
        body: "You choose the garment, colour and quantity. We confirm the decoration method and placement, prepare a proof for your approval, then produce and inspect the order.",
      },
      {
        title: "What you can bring",
        body: "An idea, a logo file or a reference photo is enough to start. Nothing has to be finished before the conversation.",
      },
    ],
    next: [
      { title: "Send the brief", body: "The garment, the quantity and your logo or reference — a few taps, no budget needed." },
      { title: "We quote and confirm", body: "The decoration method, the placement and the price, reviewed by the studio." },
      { title: "Proof, then production", body: "Nothing is produced until you have approved the proof." },
    ],
    crossover: {
      text: "Need a different fit or construction?",
      label: "Explore Custom Apparel",
      to: "/services/custom-apparel",
    },
  },
  custom: {
    promise: "An original garment developed around your fit, your fabric and your construction.",
    facts: [
      { label: "Start from", value: "A concept or a reference" },
      { label: "Minimum", value: "Set by the supplier" },
      { label: "Before production", value: "A sample you approve" },
    ],
    sections: [
      {
        title: "Best fit",
        body: "Brands and organizations that need a piece that doesn't exist yet — a particular fit, a purpose-built detail or a fabric you can't find off the shelf.",
      },
      {
        title: "How it works",
        body: "We start from your concept, define the specifications, source materials and sample as needed. You approve the sample before production is scheduled and coordinated.",
      },
      {
        title: "What you can bring",
        body: "A sketch, a reference, a tech pack or a sample. Any one of them is useful — you don't need all four.",
      },
    ],
    next: [
      { title: "Send the concept", body: "A sketch, a reference, a tech pack or a sample is enough to begin." },
      { title: "We scope and sample", body: "Specifications, materials and a sample priced to the scope of the work." },
      { title: "Approve, then produce", body: "Production is scheduled only once the sample is approved." },
    ],
    crossover: {
      text: "Adding artwork to an existing piece?",
      label: "Explore Branded Apparel",
      to: "/services/branded-apparel",
    },
  },
};