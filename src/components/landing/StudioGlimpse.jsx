import { ArrowUp } from "lucide-react";
import { Eyebrow } from "@/components/landing/primitives";

/**
 * A short look inside ORA — the "Explore our studio" destination until the
 * full /studio homepage is designed and approved.
 */
export function StudioGlimpse({ copy, signature, onBegin }) {
  return (
    <section id="studio" aria-labelledby="studio-heading" className="relative scroll-mt-0 bg-ora-ink text-ora-ink-text">
      <div className="mx-auto max-w-ora px-ora-gutter py-16 sm:py-24">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <div className="flex items-center gap-4">
              <span aria-hidden="true" className="h-px w-10 bg-ora-cream/60" />
              <Eyebrow className="text-ora-ink-muted">{copy.eyebrow}</Eyebrow>
            </div>
            <h2
              id="studio-heading"
              className="mt-6 max-w-[18ch] font-ora-display text-[clamp(2rem,3.6vw,3rem)] font-normal leading-[1.05] tracking-[-0.02em]"
            >
              {copy.title}
            </h2>
          </div>
          <ol className="grid gap-px border border-ora-cream/15 bg-ora-cream/15 sm:grid-cols-2">
            {copy.pillars.map((pillar) => (
              <li key={pillar.title} className="bg-ora-ink p-6 sm:p-7">
                <span className="text-[10.5px] uppercase tracking-eyebrow text-ora-ink-muted">{pillar.numeral}</span>
                <p className="mt-6 font-ora-display text-[28px] leading-none">{pillar.title}</p>
                <p className="mt-3 text-[13.5px] leading-relaxed text-ora-ink-muted">{pillar.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-14 flex flex-col gap-6 border-t border-ora-cream/15 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-ora-display text-[24px] italic">{signature}</p>
          <button
            type="button"
            onClick={onBegin}
            className="inline-flex min-h-[48px] items-center gap-3 self-start text-[12px] font-medium uppercase tracking-[0.18em] text-ora-ink-text underline decoration-ora-cream/30 underline-offset-[7px] hover:decoration-ora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-cream sm:self-auto"
          >
            Begin your project
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({ links }) {
  return (
    <footer className="border-t border-ora-cream/15 bg-ora-ink text-ora-ink-muted">
      <div className="mx-auto flex max-w-ora flex-col gap-4 px-ora-gutter py-8 text-[12px] sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} ORA Collective Studios</p>
        <nav aria-label="Other ways to start" className="flex flex-wrap gap-x-6 gap-y-2">
          {links}
        </nav>
      </div>
    </footer>
  );
}
