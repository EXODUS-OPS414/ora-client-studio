import { createFileRoute } from "@tanstack/react-router";
import { ActionLink } from "@/components/public/ActionLink";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { Section } from "@/components/public/Section";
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
        title="From inquiry to delivery"
        lead="Six steps, and the same studio accountable for all of them. An inquiry is not an order, and a quote is an estimate until you accept it."
      />

      <div className="mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)]">
        <ol className="mt-[clamp(40px,6vw,72px)] border-t border-pub-line">
          {PROCESS_STEPS.map((step) => (
            <li key={step.num} className="grid gap-4 border-b border-pub-line py-7 md:grid-cols-[auto_1fr_1.2fr] md:items-baseline md:gap-8">
              <span className="text-[11px] tabular-nums uppercase tracking-[0.24em] text-pub-muted">{step.num}</span>
              <div>
                <h2 className="font-ora-display text-[clamp(24px,2.6vw,32px)] leading-[1.1]">{step.label}</h2>
                <p className="mt-1.5 text-[10.5px] uppercase tracking-[0.2em] text-pub-muted">{step.owner}</p>
              </div>
              <div>
                <p className="max-w-[52ch] text-[15.5px] leading-[1.6]">{step.body}</p>
                <p className="mt-3 max-w-[52ch] text-[13.5px] leading-[1.55] text-pub-muted">
                  <span className="uppercase tracking-[0.16em]">Next · </span>
                  {step.next}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <Section title={PROCESS_EXAMPLE.title} intro={PROCESS_EXAMPLE.intro}>
        <div className="grid gap-10 border-t border-pub-line pt-8 md:grid-cols-2 md:gap-16">
          {[PROCESS_EXAMPLE.branded, PROCESS_EXAMPLE.custom].map((path) => (
            <div key={path.label}>
              <h3 className="text-[11px] uppercase tracking-[0.24em] text-pub-muted">{path.label}</h3>
              <ol className="mt-4 space-y-3 text-[15px] leading-[1.6]">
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

      <div className="mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)] pb-[clamp(48px,7vw,96px)]">
        <div className="border-t border-pub-line pt-8">
          <ActionLink to="/" hash="begin">
            Start a Project
          </ActionLink>
        </div>
      </div>
    </PublicShell>
  );
}