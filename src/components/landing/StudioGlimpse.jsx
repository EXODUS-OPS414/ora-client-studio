import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { OraLockup } from "@/components/landing/OraLockup";

/**
 * "Inside ORA" — the closing chapter of the homepage: the four pillars, then the four doors a
 * visitor needs next (services, process, the studio, their projects).
 *
 * It stands on its own limestone plane rather than repeating the hero's room behind the type, so
 * the page steps down through three surfaces — hero, ivory form, limestone close — and the hero
 * photograph is never shown twice. The cards stay on clean ivory paper above that plane.
 */

const DOORS = [
  {
    numeral: "01",
    label: "Services",
    to: "/services",
    lead: "Two ways to begin: an existing garment, or an original concept.",
  },
  {
    numeral: "02",
    label: "Our Process",
    to: "/process",
    lead: "Six stages, one studio accountable from inquiry to delivery.",
  },
  {
    numeral: "03",
    label: "About the Studio",
    to: "/about",
    lead: "Who we are, and how we work alongside you.",
  },
  {
    numeral: "04",
    label: "My Projects",
    to: "/projects",
    lead: "Follow your project, files and updates in the portal.",
  },
];

export function StudioGlimpse({ copy, onBegin }) {
  return (
    <section
      id="studio"
      aria-labelledby="studio-heading"
      className="pub-tex pub-tex-concrete relative isolate scroll-mt-0 overflow-hidden bg-pub-plane text-pub-ink"
    >
      {/* Limestone, not the hero photograph: the closing chapter is its own plane, seamed in steel. */}
      <span className="pub-steel-rule absolute inset-x-0 top-0" aria-hidden="true" />

      <div className="pub-frame py-[calc(var(--pub-space-band)*1.5)]">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-20">
          <div>
            <p className="flex items-baseline gap-4 text-[12px] uppercase tracking-[0.14em] text-pub-muted">
              <span aria-hidden="true" className="h-px w-10 self-center bg-pub-oak" />
              {copy.eyebrow}
            </p>
            <h2
              id="studio-heading"
              className="mt-6 font-ora-display text-[clamp(2.4rem,4.2vw,3.8rem)] font-normal italic leading-[1.02]"
            >
              {copy.title}
            </h2>
          </div>

          <ol className="grid gap-px bg-pub-line sm:grid-cols-2">
            {copy.pillars.map((pillar) => (
              <li key={pillar.title} className="bg-pub-canvas p-7 sm:p-8">
                <span className="text-[12px] tabular-nums tracking-[0.14em] text-pub-oak">{pillar.numeral}</span>
                <p className="mt-6 font-ora-display text-[clamp(1.6rem,2.2vw,2rem)] leading-none">{pillar.title}</p>
                <p className="mt-3 max-w-[34ch] text-[13.5px] leading-relaxed text-pub-muted">{pillar.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <nav
          aria-label="Explore the studio"
          className="mt-16 grid gap-px border-t border-pub-line bg-pub-line sm:grid-cols-2 lg:grid-cols-4"
        >
          {DOORS.map((door) => (
            <Link
              key={door.to}
              to={door.to}
              className="group flex flex-col justify-between gap-8 bg-pub-canvas px-6 py-8 transition-colors hover:bg-pub-field focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-pub-focus"
            >
              <span className="flex items-baseline justify-between gap-4">
                <span className="text-[12px] tabular-nums tracking-[0.14em] text-pub-oak">{door.numeral}</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="h-4 w-4 text-pub-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </span>
              <span>
                <span className="block text-[13px] uppercase tracking-[0.16em]">{door.label}</span>
                <span className="mt-2 block text-[13px] leading-relaxed text-pub-muted">{door.lead}</span>
              </span>
            </Link>
          ))}
        </nav>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
          <p className="font-ora-display text-[clamp(1.5rem,2.2vw,2rem)] italic text-pub-muted">Ideation to Creation.</p>
          <button
            type="button"
            onClick={onBegin}
            className="group inline-flex min-h-[48px] items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
          >
            <span className="relative pb-2 text-[13px] uppercase tracking-[0.16em]">
              Start a project
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-pub-accent" />
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className="-mt-2 h-4 w-4 text-pub-oak transition-transform group-hover:-translate-y-0.5"
            />
          </button>
        </div>
      </div>
    </section>
  );
}

export function LandingFooter({ links }) {
  return (
    <footer className="pub-tex pub-tex-fabric border-t border-ora-line bg-ora-base text-ora-muted">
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