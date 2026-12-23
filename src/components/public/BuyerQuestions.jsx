import { Plus } from "lucide-react";
import { MessageStudio } from "./MessageStudio";

const answers = {
  cost: ["What determines the price?", "For an existing garment, the main factors are the piece, quantity, artwork size and placement. Original garments can also require pattern work, fabric sourcing and samples. Tell us what you have in mind and we’ll quote the work before you commit."],
  branded: ["Can I order fewer than 12 pieces?", "Most branded orders start at 12 pieces. Enter the actual quantity you need. We’ll check the garment and decoration method before confirming whether a smaller run is possible."],
  custom: ["Can I start with one sample?", "You can request a sample first. We’ll review the design, materials and sample cost with you. Minimum quantities for a production run depend on the supplier."],
  date: ["Can you meet my event or launch date?", "Choose a fixed date in the inquiry and tell us when the garments need to arrive. We check availability, approvals, production and transit before confirming a delivery date."],
  art: ["What if my artwork isn’t finished?", "A short description or reference photo is enough to start. We’ll identify any artwork or technical files needed for production and explain the cost of preparing them."],
  approval: ["Does sending a request place an order?", "No. You can submit without an account or payment. We review the scope and send a quote. You review the artwork proof or garment sample before production."],
};

export function BuyerQuestions({ service }) {
  const keys = service ? [service, "cost", "date"] : ["cost", "branded", "custom", "date", "art", "approval"];
  return (
    <section aria-labelledby="buyer-questions" className="pub-frame grid gap-7 border-t border-pub-line py-12 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:py-20">
      <div>
        <h2 id="buyer-questions" className="font-ora-display text-[clamp(2.2rem,4vw,4.3rem)] leading-none tracking-[-0.035em]">Before you <em>begin.</em></h2>
        <MessageStudio className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4">Ask the studio a question</MessageStudio>
      </div>
      <div className="divide-y divide-pub-line border-y border-pub-line">
        {keys.map((key) => (
          <details key={key} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-5 py-4 text-left text-base focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">
              {answers[key][0]}<Plus aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-45" />
            </summary>
            <p className="max-w-[60ch] pb-6 pr-4 text-[15px] leading-relaxed text-pub-muted">{answers[key][1]}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
