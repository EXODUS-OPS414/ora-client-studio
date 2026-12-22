import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { DESKTOP_ROOM_URL } from "@/components/landing/StudioDesktopHero";
import { OraLockup } from "@/components/landing/OraLockup";
import { MenuButton } from "@/components/public/MenuButton";
import { SERVICE_LIST } from "@/components/public/navigation";

/*
 * The homepage opening below 1200px: the same composition as the desktop hero, stacked for a
 * phone and spread across a tablet. The room photograph, the cream lock-up and the staggered
 * "Ideation to / Creation." headline sit on the image; the lead, the action and the two services
 * sit on the ivory paper beneath it. Above 1200px the desktop hero takes over (see ora9-shell).
 */

const creamNav =
  "inline-flex min-h-[44px] items-center text-[12px] font-medium uppercase tracking-[0.16em] text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus";

export function StudioMobileHero({ copy, seasonal, exploreHref, onBegin, account }) {
  return (
    <section aria-labelledby="ora-hook" className="bg-pub-canvas text-pub-ink">
      <div className="relative isolate overflow-hidden bg-ora-base">
        <img
          src={DESKTOP_ROOM_URL}
          alt=""
          width={2048}
          height={1072}
          fetchPriority="high"
          className="absolute inset-0 -z-10 h-full w-full object-cover object-center"
        />
        {/* The shade the cream type needs, top and bottom, as the desktop hero sets it. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-b from-black/80 via-black/20 to-black/75"
        />

        {/* Tall enough to hold the lock-up and the headline on a phone, shorter on a tablet so the
            photograph is cropped less and the form below it stays in reach. */}
        <div className="flex min-h-[68svh] flex-col px-6 pb-10 pt-6 sm:min-h-[54svh] sm:px-10 sm:pt-8">
          <div className="flex items-center justify-between gap-4">
            <a
              href="/"
              aria-label="ORA Collective Studios — home"
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
            >
              <OraLockup compact />
            </a>
            <div className="flex items-center gap-5">
              <span className="hidden sm:inline-flex">{account}</span>
              <MenuButton className={creamNav} onStart={onBegin}>
                Menu
              </MenuButton>
            </div>
          </div>

          <div className="mt-auto">
            <p className="text-[11px] uppercase tracking-[0.26em] text-ora-champagne">Apparel design studio</p>
            <h1
              id="ora-hook"
              className="hero-display mt-4 text-[clamp(2.9rem,13.5vw,5.2rem)] leading-[0.95] text-ora-cream"
            >
              <span className="block italic">Ideation to</span>
              <span className="block">Creation.</span>
            </h1>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1280px] px-6 pb-14 pt-9 sm:px-10 sm:pt-12">
        <p className="max-w-[44ch] text-[15.5px] leading-[1.65] text-pub-muted">{copy.service}</p>

        <div className="mt-7 flex flex-wrap items-center gap-x-8 gap-y-4">
          <button
            type="button"
            onClick={onBegin}
            className="group inline-flex min-h-[48px] items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
          >
            <span className="relative pb-2 text-[13px] uppercase tracking-[0.16em]">
              {copy.primaryCta}
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-pub-accent" />
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className="-mt-2 h-4 w-4 text-pub-oak transition-transform group-hover:-translate-y-0.5"
            />
          </button>
          <Link to={exploreHref} className="min-h-[44px] inline-flex items-center text-[12px] uppercase tracking-[0.16em] text-pub-muted transition-colors hover:text-pub-ink">
            {copy.secondaryCta}
          </Link>
        </div>

        <ul className="mt-10 grid gap-px border-t border-pub-line bg-pub-line sm:grid-cols-2">
          {SERVICE_LIST.map((service) => (
            <li key={service.key} className="bg-pub-canvas pt-5">
              <Link to={service.to} className="group flex items-start justify-between gap-4">
                <span>
                  <span className="block text-[13px] uppercase tracking-[0.16em]">{service.name}</span>
                  <span className="mt-1.5 block max-w-[32ch] text-[13px] leading-relaxed text-pub-muted">
                    {service.lead}
                  </span>
                </span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-pub-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </li>
          ))}
        </ul>

        {seasonal?.enabled && (seasonal.greeting || seasonal.verse) ? (
          <aside aria-label="Seasonal greeting" className="mt-10 border-t border-pub-line pt-6">
            {seasonal.greeting ? (
              <p className="text-[10.5px] uppercase tracking-[0.22em] text-pub-oak">{seasonal.greeting}</p>
            ) : null}
            {seasonal.verse ? (
              <p className="mt-2 max-w-[40ch] font-display text-[15px] italic leading-relaxed text-pub-muted">
                {seasonal.reference ? <span>{seasonal.reference}: </span> : null}
                <q>{seasonal.verse}</q>
              </p>
            ) : null}
          </aside>
        ) : null}
      </div>
    </section>
  );
}