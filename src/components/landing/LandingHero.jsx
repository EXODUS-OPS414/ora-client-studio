import { ArrowDown } from "lucide-react";
import atelierUrl from "@/assets/ora/atelier.webp";
import lightBearersUrl from "@/assets/ora/ora-light-bearers.webp";
import logoUrl from "@/assets/ora/ora-logo-cream.webp";
import rickUrl from "@/assets/ora/rick-renrick-palmer.webp";
import rickMatteUrl from "@/assets/ora/rick-edge-matte.webp";
import wordmarkUrl from "@/assets/ora/collective-studios-wordmark.svg";
import { ChampagneArrow, PrimaryButton } from "@/components/landing/primitives";

// Assets the route preloads so the opening frame paints at once.
export const HERO_PRELOAD = [atelierUrl, rickUrl, rickMatteUrl, logoUrl];

/*
 * Frame 06's set, layer by layer, positioned in percentages of its 1440 × 907 frame
 * (see .ora-scene in src/design/tokens.css). Nothing here is decorative filler:
 * each layer maps to a named node in the Figma file.
 */
const pct = (x, y, w, h) => ({
  left: `${(x / 1440) * 100}%`,
  top: `${(y / 907) * 100}%`,
  width: `${(w / 1440) * 100}%`,
  height: `${(h / 907) * 100}%`,
});

export function HeroScene({ credit }) {
  return (
    <div aria-hidden="true" className="ora-scene-viewport bg-ora-base">
      <div className="ora-scene ora-settle">
        {/* 74:7 · Espresso Fashion Atelier with Sunlit Moodboard */}
        <img src={atelierUrl} alt="" className="absolute max-w-none object-cover" style={pct(-71, -78, 1580, 995)} />
        {/* 46:23 · ORA Light-Bearers mark, soft-light at 7% */}
        <img
          src={lightBearersUrl}
          alt=""
          className="ora-lightbearers absolute max-w-none"
          style={pct(94, -217, 1254, 1254)}
        />
        {/* 46:24 · Rick — contact shadows, then the original photograph with reversible lighting */}
        <span
          className="ora-rick-shadow"
          style={{
            ...pct(410, 788, 312, 73),
            background:
              "linear-gradient(90deg, rgb(6 3 2 / 0.63), rgb(6 3 2 / 0.42) 40%, rgb(6 3 2 / 0.05))",
            filter: "blur(10px)",
          }}
        />
        <span className="ora-rick-shadow" style={{ ...pct(412, 787, 43, 11), background: "rgb(5 2 1 / 0.5)", filter: "blur(2.7px)" }} />
        <span className="ora-rick-shadow" style={{ ...pct(451, 796, 68, 10), background: "rgb(5 2 1 / 0.63)", filter: "blur(2.7px)" }} />
        {/* 46:29 · Edge matte — Figma's alpha mask over the photograph and its lighting */}
        <div
          className="absolute"
          style={{
            ...pct(241, 102, 471, 706),
            WebkitMaskImage: `url(${rickMatteUrl})`,
            maskImage: `url(${rickMatteUrl})`,
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
          }}
        >
          <img
            src={rickUrl}
            alt=""
            width={1024}
            height={1536}
            fetchPriority="high"
            className="ora-rick-photo absolute inset-0 h-full w-full max-w-none object-cover"
          />
          <span className="ora-rick-key absolute inset-0" />
          <span className="ora-rick-negative absolute inset-0" />
          <span className="ora-rick-floor absolute inset-0" />
        </div>
        {/* 46:47 · Photograph credit */}
        {credit ? (
          <p
            className="absolute hidden whitespace-nowrap font-ora-display text-[clamp(14px,1.67cqw,24px)] italic text-ora-cream/[0.36] lg:block"
            style={{ left: `${(99 / 1440) * 100}%`, top: `${(793 / 907) * 100}%` }}
          >
            {credit}
          </p>
        ) : null}
      </div>
      <div className="absolute inset-0 overflow-hidden">
        <div className="ora-grain" />
      </div>
    </div>
  );
}

/** The ORA lock-up from Frame 06: logo, hairline divider, "Collective Studios". */
export function OraLockup({ className = "", compact = false }) {
  return (
    <span className={`flex items-center ${className}`}>
      <img
        src={logoUrl}
        alt="ORA"
        width={175}
        height={58}
        className={`w-auto drop-shadow-[0_4px_4px_rgba(0,0,0,0.25)] ${compact ? "h-9" : "h-10 sm:h-[58px]"}`}
      />
      <span aria-hidden="true" className={`mx-4 w-px bg-ora-cream sm:mx-5 ${compact ? "h-9" : "h-10 sm:h-[62px]"}`} />
      <img
        src={wordmarkUrl}
        alt="Collective Studios"
        width={155}
        height={43}
        className={`w-auto ${compact ? "h-[26px]" : "h-[30px] sm:h-[42px]"}`}
      />
    </span>
  );
}

const navLink =
  "inline-flex min-h-[44px] items-center text-[12.5px] font-medium uppercase tracking-ora-nav text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus";

export function LandingHeader({ exploreHref, exploreLabel, startLabel, onStart, account }) {
  return (
    <header className="relative z-10">
      <div className="mx-auto flex max-w-ora items-center justify-between gap-6 px-[clamp(16px,1.5vw,22px)] pt-4 sm:pt-5">
        <a
          href="/"
          aria-label="ORA Collective Studios — home"
          className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
        >
          <OraLockup />
        </a>
        <nav aria-label="Primary" className="flex items-center gap-[clamp(20px,2.6vw,40px)] pr-[clamp(4px,3.5vw,58px)]">
          <a href={exploreHref} className={`${navLink} hidden md:inline-flex`}>
            {exploreLabel}
          </a>
          {account}
          <button type="button" onClick={onStart} className={`${navLink} hidden sm:inline-flex`}>
            {startLabel}
          </button>
        </nav>
      </div>
    </header>
  );
}

/**
 * The opening frame: Frame 06's set and Rick on the left, the intake's own hook on the right,
 * set in Frame 06's type. Props only — copy comes from content.js, actions from the page.
 */
export function LandingHero({ copy, chapters, exploreHref, onBegin, header }) {
  return (
    <section
      aria-labelledby="ora-hook"
      className="relative isolate overflow-hidden bg-ora-base text-ora-parchment lg:min-h-[max(100svh,720px)]"
    >
      {/* Phones: the set fills the top of the screen; desktop: the whole frame. */}
      <div className="absolute inset-x-0 top-0 h-[min(78svh,640px)] lg:inset-0 lg:h-auto">
        <HeroScene credit={copy.credit} />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-b from-transparent via-ora-base/80 to-ora-base lg:hidden"
        />
      </div>

      <div className="relative flex min-h-[inherit] flex-col">
        {header}

        <div className="mx-auto grid w-full max-w-ora flex-1 px-ora-gutter lg:grid-cols-[minmax(0,52.6%)_minmax(0,1fr)]">
          <div aria-hidden="true" className="h-[min(44svh,360px)] lg:h-auto" />
          <div className="flex flex-col justify-center pb-12 lg:pb-[clamp(96px,14svh,150px)] lg:pt-10">
            <div className="ora-fade flex items-center gap-4" style={{ "--ora-i": 0 }}>
              <span aria-hidden="true" className="h-[2px] w-12 bg-ora-champagne" />
              <p className="text-[11.5px] font-medium uppercase tracking-ora-wide text-ora-champagne">{copy.overline}</p>
            </div>

            <h1 id="ora-hook" className="mt-5 flex flex-col font-ora-display font-normal italic text-ora-parchment">
              {/* Frame 06's staggered pair: a lighter lead line, then the key line larger and set left. */}
              {copy.hookLines.map((line, i) => (
                <span key={line}>
                  <span
                    className="ora-rise block text-ora-hero-lead lg:pl-[clamp(40px,8vw,150px)]"
                    style={{ "--ora-i": i }}
                  >
                    {line}
                  </span>{" "}
                </span>
              ))}
              <span className="ora-rise -mt-1 block text-ora-hero-key" style={{ "--ora-i": copy.hookLines.length }}>
                {copy.hookEmphasis}
              </span>
            </h1>

            <p
              className="ora-fade mt-6 flex flex-wrap items-center gap-x-[clamp(10px,1.6vw,22px)] gap-y-1 text-[clamp(12px,1.1vw,16px)] uppercase tracking-[0.09em] text-ora-parchment"
              style={{ "--ora-i": 5 }}
            >
              {copy.values.map((value, i) => (
                <span key={value} className="flex items-center gap-x-[clamp(10px,1.6vw,22px)]">
                  {i > 0 ? (
                    <span aria-hidden="true" className="text-ora-parchment/80">
                      /
                    </span>
                  ) : null}
                  {value}
                </span>
              ))}
            </p>

            <p
              className="ora-fade mt-6 max-w-[36ch] text-[16px] font-light leading-[1.6] text-ora-cream/85 sm:text-[17px]"
              style={{ "--ora-i": 6 }}
            >
              {copy.subline}
            </p>

            <div className="ora-fade mt-9 flex flex-wrap items-center gap-x-10 gap-y-6" style={{ "--ora-i": 8 }}>
              <PrimaryButton onClick={onBegin} className="w-full sm:w-auto sm:min-w-[260px]">
                {copy.primaryCta}
                <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
              </PrimaryButton>
              {/* Frame 06's CTA: tracked caps, a fine champagne underline and arrow. */}
              <a
                href={exploreHref}
                className="group inline-flex min-h-[44px] items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
              >
                <span className="relative pb-2 text-[15px] uppercase tracking-[0.07em] text-ora-parchment">
                  {copy.secondaryCta}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-ora-champagne transition-transform duration-ora ease-ora group-hover:scale-x-[1.08]"
                  />
                </span>
                <ChampagneArrow className="-mt-2 transition-transform duration-ora ease-ora group-hover:translate-x-1" />
              </a>
            </div>

            <p
              className="ora-fade mt-7 text-[10.5px] uppercase tracking-[0.12em] text-ora-champagne sm:text-[11px] sm:tracking-ora-wide"
              style={{ "--ora-i": 9 }}
            >
              {copy.promise}
            </p>
          </div>
        </div>

        {/* Frame 06's lower bar — here, the three chapters ahead, split by champagne rules. */}
        <div className="relative border-t border-ora-cream/10 bg-ora-base/40 backdrop-blur-[2px] lg:border-0 lg:bg-transparent lg:backdrop-blur-none">
          <ol className="mx-auto grid max-w-ora grid-cols-3 px-ora-gutter py-5 lg:py-7">
            {chapters.map((chapter, i) => (
              <li
                key={chapter.key}
                className="ora-fade relative flex items-center justify-center px-2 text-center"
                style={{ "--ora-i": 10 + i }}
              >
                {i > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-8 w-[2px] -translate-y-1/2 bg-ora-champagne lg:h-10"
                  />
                ) : null}
                <span className="flex flex-col items-center gap-1 sm:flex-row sm:gap-3">
                  <span className="font-ora-display text-[18px] italic text-ora-champagne sm:text-[22px]">
                    {chapter.numeral}
                  </span>
                  <span className="text-[10.5px] uppercase tracking-[0.14em] text-ora-parchment sm:text-[clamp(11px,1.25vw,18px)] sm:tracking-[0.16em]">
                    {chapter.title}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
