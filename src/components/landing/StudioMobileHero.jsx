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
        <div className="flex min-h-[68svh] flex-col px-6 pb-10 pt-6 landscape:min-h-[80svh] sm:min-h-[54svh] sm:px-10 sm:pt-8">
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

          {/* The type takes the open right side of the frame, as it does on the desktop hero, so a
              rotated phone no longer stacks it over the busiest part of the photograph. */}
          <div className="mt-auto ml-auto max-w-[26ch] text-right">
            <p className="text-[11px] uppercase tracking-[0.26em] text-ora-champagne">Apparel design studio</p>
            <h1
              id="ora-hook"
              className="hero-display mt-4 text-[clamp(2.6rem,12vw,5.2rem)] leading-[0.95] text-ora-cream"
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

        {/* One door per row, the arrow beside its own name: in landscape a two-column split left the
            arrow stranded against the divider and the second name crowding it. */}
        <ul className="mt-10 border-t border-pub-line">
          {SERVICE_LIST.map((service) => (
            <li key={service.key} className="border-b border-pub-line">
              <Link to={service.to} className="group block py-4">
                <span className="inline-flex items-center gap-2 text-[13px] uppercase tracking-[0.16em]">
                  {service.name}
                  <ArrowUpRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-pub-oak transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </span>
                <span className="mt-1.5 block max-w-[34ch] text-[13px] leading-relaxed text-pub-muted">
                  {service.lead}
                </span>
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