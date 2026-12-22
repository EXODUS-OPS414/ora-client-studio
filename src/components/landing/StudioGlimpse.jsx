const folds = "https://media.base44.com/images/public/6b10371899fcac0713172fd2/67e944768f99eb09ab1e148444320172_stack.webp";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { OraLockup } from "@/components/landing/OraLockup";

const DOORS = [
  {
    label: "Services",
    to: "/services",
    lead: "Two ways to begin: an existing garment, or an original concept.",
  },
  {
    label: "Our Process",
    to: "/process",
    lead: "Six stages, one studio accountable from inquiry to delivery.",
  },
  {
    label: "About the Studio",
    to: "/about",
    lead: "Who we are, and how we work alongside you.",
  },
  {
    label: "My Projects",
    to: "/projects",
    lead: "Follow your project, files and updates in the portal.",
  },
];

export function StudioGlimpse({ copy, onBegin }) {
  return (
    <section id="studio" aria-labelledby="studio-heading" className="bg-pub-canvas text-pub-ink">
      <div className="pub-tex pub-tex-fabric bg-[#23241f] text-pub-canvas">
        <div className="pub-frame grid items-center gap-9 py-[var(--pub-space-band)] md:grid-cols-[1fr_1.2fr] md:gap-[7vw]">
          <img src={folds} alt="Folded ivory and charcoal knits on brushed steel" loading="lazy" width="500" height="500"
            className="h-[65vw] w-full object-cover md:h-auto" />
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#d3d0c4]">{copy.eyebrow}</p>
            <h2 id="studio-heading" className="mb-8 mt-5 font-ora-display text-[clamp(2.6rem,4.4vw,4.8rem)] leading-none tracking-[-0.04em]">
              One studio, <em>four disciplines.</em>
            </h2>
            <ol>
              {copy.pillars.map((pillar) => (
                <li key={pillar.title} className="grid grid-cols-[1fr_1.55fr] items-center gap-4 border-t border-white/25 py-4">
                  <h3 className="font-ora-display text-[clamp(1.7rem,2.4vw,2.6rem)] leading-none">{pillar.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#d3d0c4]">{pillar.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <div className="pub-frame py-10">
        <nav aria-label="Explore the studio" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {DOORS.map((door) => (
            <Link key={door.to} to={door.to} className="group border-t border-pub-line pt-4 hover:text-pub-oak">
              <span className="flex items-center justify-between gap-4 font-ora-display text-[1.9rem] leading-none">
                {door.label}<ArrowUpRight aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="mt-3 block text-[14px] leading-relaxed text-pub-muted">{door.lead}</span>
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
