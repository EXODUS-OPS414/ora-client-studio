import { ArrowUp } from "lucide-react";
import atelierUrl from "@/assets/ora/atelier.webp";
import { Eyebrow } from "@/components/landing/primitives";
import { OraLockup } from "@/components/landing/LandingHero";

/**
 * A short look inside ORA — the "Explore our studio" destination until the
 * full public studio homepage is designed and approved.
 */
export function StudioGlimpse({ copy, signature, onBegin }) {
  return (
    <section
      id="studio"
      aria-labelledby="studio-heading"
      className="relative isolate scroll-mt-0 overflow-hidden bg-ora-base text-ora-text"
    >
      {/* The atelier from Frame 06, dimmed to a backdrop. */}
      <img
        src={atelierUrl}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="absolute inset-0 -z-10 h-full w-full object-cover object-left opacity-[0.22]"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-ora-base/40 via-ora-base/80 to-ora-base" />

      <div className="mx-auto max-w-ora px-ora-gutter py-20 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <div className="flex items-center gap-4">
              <span aria-hidden="true" className="h-[2px] w-12 bg-ora-champagne" />
              <Eyebrow>{copy.eyebrow}</Eyebrow>
            </div>
            <h2
              id="studio-heading"
              className="mt-7 max-w-[17ch] font-ora-display text-[clamp(2.3rem,4.2vw,3.6rem)] font-normal italic leading-[1.05] text-ora-parchment"
            >
              {copy.title}
            </h2>
          </div>
          <ol className="grid gap-px overflow-hidden rounded-ora-field border border-ora-line bg-ora-line sm:grid-cols-2">
            {copy.pillars.map((pillar) => (
              <li key={pillar.title} className="bg-ora-surface/95 p-7 sm:p-8">
                <span className="text-[12px] tabular-nums tracking-ora-wide text-ora-champagne">{pillar.numeral}</span>
                <p className="mt-7 font-ora-display text-[32px] font-medium leading-none">{pillar.title}</p>
                <p className="mt-3 text-[14px] font-light leading-relaxed text-ora-muted">{pillar.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-16 flex flex-col gap-6 border-t border-ora-line pt-9 sm:flex-row sm:items-center sm:justify-between">
          {signature ? (
            <p className="font-ora-display text-[clamp(1.5rem,2.2vw,2rem)] italic text-ora-parchment">{signature}</p>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onBegin}
            className="group inline-flex min-h-[48px] items-center gap-4 self-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus sm:self-auto"
          >
            <span className="relative pb-2 text-[15px] uppercase tracking-[0.07em] text-ora-parchment">
              Begin your project
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-ora-champagne" />
            </span>
            <ArrowUp
              className="-mt-2 h-5 w-5 text-ora-champagne transition-transform group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({ links }) {
  return (
    <footer className="border-t border-ora-line bg-ora-base text-ora-muted">
      <div className="mx-auto flex max-w-ora flex-col gap-6 px-ora-gutter py-10 text-[12.5px] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-4">
          <OraLockup compact />
          <p className="font-light">© {new Date().getFullYear()} ORA Collective Studios</p>
        </div>
        <nav aria-label="Other ways to start" className="flex flex-wrap gap-x-7 gap-y-1">
          {links}
        </nav>
      </div>
    </footer>
  );
}
