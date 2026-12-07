import { Fragment } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import { ORA_LOGO_URL } from "@/components/site/Wordmark";
import { Eyebrow, PrimaryButton } from "@/components/landing/primitives";

/** Corner registration marks, like a film frame. */
function FrameMarks() {
  const mark = "absolute h-4 w-4 border-ora-cream/40";
  return (
    <span aria-hidden="true">
      <span className={`${mark} left-0 top-0 border-l border-t`} />
      <span className={`${mark} right-0 top-0 border-r border-t`} />
      <span className={`${mark} bottom-0 left-0 border-b border-l`} />
      <span className={`${mark} bottom-0 right-0 border-b border-r`} />
    </span>
  );
}

/**
 * The opening: a cinematic title sequence on the ink surface.
 * Props only — copy comes from content.js, actions from the page.
 */
export function LandingHero({ copy, chapters, exploreHref, onBegin, header }) {
  const words = copy.hookLead.split(" ");

  return (
    <section aria-labelledby="ora-hook" className="relative isolate overflow-hidden bg-ora-ink text-ora-ink-text">
      <div aria-hidden="true" className="ora-projector" />
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <div className="ora-grain" />
      </div>

      <div className="relative">
        {header}

        <div className="mx-auto grid max-w-ora gap-12 px-ora-gutter pb-10 pt-10 sm:pt-14 lg:min-h-[calc(100svh-84px)] lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:gap-16 lg:pb-14">
          <div>
            <div className="ora-fade flex items-center gap-4" style={{ "--ora-i": 0 }}>
              <span aria-hidden="true" className="h-px w-10 bg-ora-cream/60" />
              <Eyebrow className="text-ora-ink-muted">{copy.eyebrow}</Eyebrow>
            </div>

            <h1
              id="ora-hook"
              className="mt-8 max-w-[11ch] font-ora-display text-ora-hook font-normal text-ora-ink-text sm:mt-10"
            >
              {/* Real spaces between the animated words, so the heading reads as a sentence. */}
              {words.map((word, i) => (
                <Fragment key={`${word}-${i}`}>
                  <span className="ora-rise" style={{ "--ora-i": i }}>
                    {word}
                  </span>{" "}
                </Fragment>
              ))}
              <span className="ora-rise italic" style={{ "--ora-i": words.length }}>
                {copy.hookEmphasis}
              </span>
            </h1>

            <p
              className="ora-fade mt-7 max-w-[34ch] text-[17px] leading-[1.6] text-ora-ink-muted sm:text-[19px]"
              style={{ "--ora-i": 6 }}
            >
              {copy.subline}
            </p>

            <div className="ora-fade mt-10 flex flex-wrap items-center gap-x-8 gap-y-5" style={{ "--ora-i": 8 }}>
              <PrimaryButton tone="cream" onClick={onBegin} className="min-w-[240px]">
                {copy.primaryCta}
                <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
              </PrimaryButton>
              <a
                href={exploreHref}
                className="group inline-flex min-h-[44px] items-center gap-2 text-[12px] font-medium uppercase tracking-[0.18em] text-ora-ink-text underline decoration-ora-cream/30 decoration-1 underline-offset-[7px] transition-colors hover:decoration-ora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-cream"
              >
                {copy.secondaryCta}
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>

            <p className="ora-fade mt-6 text-[12.5px] text-ora-ink-muted" style={{ "--ora-i": 9 }}>
              {copy.promise}
            </p>
          </div>

          {/* Title card: the approved ORA artwork, shown unmodified on charcoal. */}
          <div className="ora-fade relative hidden aspect-[4/5] max-h-[620px] w-full lg:block" style={{ "--ora-i": 4 }}>
            <div className="absolute inset-0 border border-ora-cream/15 bg-ora-charcoal/60 backdrop-blur-[2px]" />
            <FrameMarks />
            <div className="relative flex h-full flex-col justify-between p-8">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-eyebrow text-ora-ink-muted">
                <span>ORA / 001</span>
                <span>Ideation to creation</span>
              </div>
              <div className="flex flex-1 items-center justify-center">
                <Image
                  src={ORA_LOGO_URL}
                  alt="ORA Collective Studios"
                  fittingType="fit"
                  className="h-36 w-auto xl:h-44"
                />
              </div>
              <div className="border-t border-ora-cream/20 pt-5">
                <p className="font-ora-display text-[26px] leading-[1.1] text-ora-ink-text">{copy.signature}</p>
                <p className="mt-3 text-[10px] uppercase tracking-eyebrow text-ora-ink-muted">
                  Design · Source · Produce · Deliver
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Contents strip: the three chapters ahead. */}
        <div className="border-t border-ora-cream/15">
          <ol className="mx-auto grid max-w-ora grid-cols-3 px-ora-gutter">
            {chapters.map((chapter, i) => (
              <li
                key={chapter.key}
                className="ora-fade border-ora-cream/15 py-5 pr-3 sm:py-6 [&:not(:first-child)]:border-l [&:not(:first-child)]:pl-4 sm:[&:not(:first-child)]:pl-6"
                style={{ "--ora-i": 10 + i }}
              >
                <span className="font-ora-display text-[20px] italic text-ora-ink-muted sm:text-[22px]">
                  {chapter.numeral}
                </span>
                <p className="mt-1 text-[12.5px] font-medium text-ora-ink-text sm:text-[13.5px]">{chapter.title}</p>
                <p className="mt-0.5 hidden text-[12px] text-ora-ink-muted sm:block">{chapter.summary}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function LandingHeader({ exploreHref, exploreLabel, account }) {
  const link =
    "inline-flex min-h-[44px] items-center text-[11px] font-medium uppercase tracking-[0.2em] text-ora-ink-muted transition-colors hover:text-ora-ink-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-cream";
  return (
    <header className="relative z-10">
      <div className="mx-auto flex h-[84px] max-w-ora items-center justify-between gap-6 px-ora-gutter">
        <a href="/" aria-label="ORA Collective Studios — home" className="flex items-center gap-3">
          <Image src={ORA_LOGO_URL} alt="" fittingType="fit" className="h-7 w-auto sm:h-8" />
          <span className="hidden text-[8.5px] font-medium uppercase leading-[1.5] tracking-eyebrow text-ora-ink-muted sm:block">
            Collective
            <br />
            Studios
          </span>
        </a>
        <nav aria-label="Primary" className="flex items-center gap-6">
          <a href={exploreHref} className={`${link} hidden sm:inline-flex`}>
            {exploreLabel}
          </a>
          {account}
        </nav>
      </div>
    </header>
  );
}
