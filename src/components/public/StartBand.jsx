import { Link } from "@tanstack/react-router";
import { DiagArrow } from "./Arrow";

/**
 * The band that closes every public page: one line, one action. It is set on the limestone plane
 * rather than a dark surface, so the page keeps its light and the single filled action is the only
 * dark mark at the end of it.
 */
export function StartBand({ title, body, service }) {
  return (
    <section className="pub-tex pub-tex-concrete border-y border-pub-line bg-pub-plane" aria-labelledby="start-band-title">
      <div className="pub-frame grid gap-8 py-[clamp(44px,6vw,92px)] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
        <div>
          <p className="pub-eyebrow text-pub-oak">Start a project</p>
          <h2
            id="start-band-title"
            className="mt-6 max-w-[20ch] font-ora-display text-[clamp(2.1rem,4.4vw,3.9rem)] font-normal italic leading-[1] tracking-[-0.02em] text-pub-ink"
          >
            {title}
          </h2>
        </div>

        <div className="lg:pb-2">
          <p className="max-w-[38ch] text-[16px] leading-[1.62] text-pub-muted">{body}</p>
          <Link
            to="/"
            hash="begin"
            search={service ? { service } : undefined}
            className="mt-7 inline-flex min-h-[52px] items-center gap-3 bg-pub-ink px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-pub-canvas transition-colors hover:bg-[#3a2f26] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
          >
            Start a project
            <DiagArrow className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}