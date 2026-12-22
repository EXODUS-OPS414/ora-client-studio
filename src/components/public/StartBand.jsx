import { Link } from "@tanstack/react-router";
import atelierUrl from "@/assets/ora/atelier.webp";
import { DiagArrow } from "./Arrow";

/**
 * The band that closes every public page: the studio behind one line, one action. Using the
 * homepage's own atelier photograph and champagne rule keeps the end of every page in the same
 * light as the landing page.
 */
export function StartBand({ title, body }) {
  return (
    <section className="pub-band" aria-labelledby="start-band-title">
      <img
        src={atelierUrl}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="absolute inset-0 -z-10 h-full w-full object-cover object-left opacity-[0.18]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-ora-base/50 via-ora-base/85 to-ora-base"
      />

      <div className="pub-frame grid gap-8 py-[clamp(48px,7vw,104px)] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
        <div>
          <p className="pub-eyebrow text-ora-champagne">Start a project</p>
          <h2
            id="start-band-title"
            className="mt-6 max-w-[20ch] font-ora-display text-[clamp(2.1rem,4.4vw,3.9rem)] font-normal italic leading-[1] tracking-[-0.02em] text-ora-parchment"
          >
            {title}
          </h2>
        </div>

        <div className="lg:pb-2">
          <p className="max-w-[38ch] text-[15px] font-light leading-[1.62] text-ora-muted">{body}</p>
          <Link
            to="/"
            hash="begin"
            className="group mt-7 inline-flex min-h-[48px] items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
          >
            <span className="relative pb-2 text-[14px] uppercase tracking-[0.07em] text-ora-parchment">
              Begin your project
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-ora-champagne" />
            </span>
            <DiagArrow className="-mt-2 h-4 w-4 text-ora-champagne transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}