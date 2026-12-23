const sample = "https://media.base44.com/images/public/6b10371899fcac0713172fd2/6cca840c58317868aa2dc2c66d3ca05e_zip.webp";
import { createFileRoute } from "@tanstack/react-router";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { Section } from "@/components/public/Section";
import { StartBand } from "@/components/public/StartBand";
import { PROCESS_EXAMPLE, PROCESS_STEPS } from "@/components/public/process-content";

export const Route = createFileRoute("/process")({
  head: () => ({
    meta: [
      { title: "Our Process — ORA Collective Studios" },
      {
        name: "description",
        content:
          "How an ORA project moves from inquiry to delivery: scope review, a written quote, your approval, production and inspection.",
      },
      { name: "theme-color", content: "#F6F4ED" },
      { property: "og:image", content: sample },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Our Process — ORA Collective Studios" },
      { property: "og:description", content: "Inquiry, quote, approval, production and delivery — step by step." },
    ],
  }),
  component: ProcessPage,
});

function ProcessPage() {
  return (
    <PublicShell>
      <PageIntro
        eyebrow="Our Process"
        title={
          <>
            From inquiry <em>to delivery</em>
          </>
        }
        lead="Six steps, and the same studio accountable for all of them. An inquiry is not an order, and a quote is an estimate until you accept it."
      />

      <div className="pub-frame grid items-start gap-8 md:grid-cols-[35%_minmax(0,1fr)] md:gap-[7vw]">
        <figure className="md:sticky md:top-8">
          <img src={sample} alt="Quarter-zip sample with thread and swatches for finish selection."
            width="500" height="500" className="h-[52vw] w-full object-cover md:h-auto" />
          <figcaption className="pub-eyebrow mt-3">Sample review · Fabric, trim and finish</figcaption>
        </figure>
        <ol className="border-t border-pub-line">
          {PROCESS_STEPS.map((step) => (
            <li key={step.num} className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 border-b border-pub-line py-6">
              <span className="pub-eyebrow mt-2">{step.num}</span>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-ora-display text-[clamp(1.7rem,2.45vw,2.6rem)] leading-none tracking-[-0.03em]">{step.label}</h2>
                <span className="pub-eyebrow" style={{ color: step.owner === "You" ? "#765632" : step.owner === "Both" ? "#466048" : "#211A15" }}>{step.owner}</span>
              </div>
              <div className="col-start-2 text-[15px] leading-relaxed text-pub-muted">
                <p>{step.body}</p>
                <p className="mt-2 text-[13px]"><span className="text-pub-ink">Next · </span>{step.next}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-[clamp(32px,4vw,56px)]">
        <Section tone="ink" title={PROCESS_EXAMPLE.title} intro={PROCESS_EXAMPLE.intro}>
          <div className="grid gap-10 border-t border-pub-line pt-8 md:grid-cols-2 md:gap-16">
            {[PROCESS_EXAMPLE.branded, PROCESS_EXAMPLE.custom].map((path) => (
              <div key={path.label}>
                <h3 className="text-[11px] uppercase tracking-[0.24em] text-pub-oak">{path.label}</h3>
                <ol className="mt-4 space-y-3 text-[15px] leading-[1.6] text-pub-ink">
                  {path.lines.map((line) => (
                    <li key={line} className="border-t border-pub-line pt-3">
                      {line}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="relative">
        <StartBand
          title="One studio. Every step."
          body="Send the idea and the date. The studio reads it, checks it against how we work, and tells you plainly what comes next."
        />
      </div>
    </PublicShell>
  );
}
