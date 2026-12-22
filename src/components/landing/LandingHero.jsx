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

// 1px transparent gif.
const BLANK_PX = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/*
 * From 1200px up the desktop hero replaces this scene, so these photographs are only fetched
 * below that width: the media condition sits on the source and the fallback stays a 1px gif.
 */
function ScopedImage({ src, ...props }) {
  return (
    <picture className="contents">
      <source media="(max-width: 1199px)" srcSet={src} />
      <img src={BLANK_PX} {...props} />
    </picture>
  );
}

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
        <ScopedImage src={atelierUrl} alt="" className="absolute max-w-none object-cover" style={pct(-71, -78, 1580, 995)} />
        {/* 46:23 · ORA Light-Bearers mark, soft-light at 7% */}
        <ScopedImage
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
          <ScopedImage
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

export function LandingHeader({ exploreHref, exploreLabel, startLabel, onStart, account, menu }) {
  return (
    <header className="relative z-10">
      <div className="flex w-full items-center justify-between gap-6 px-[clamp(16px,1.5vw,22px)] pt-4 sm:pt-5">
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
          {menu}
          <span className="hidden sm:inline-flex">{account}</span>
          <button type="button" onClick={onStart} className={`${navLink} inline-flex`}>
            {startLabel}
          </button>
        </nav>
      </div>
    </header>
  );
}

/** Frame 06's CTA (nodes 46:43–45): tracked caps, a fine champagne underline, the champagne arrow. */
function EditorialAction({ children, onClick, href, className = "" }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button", onClick })}
      className={`group inline-flex min-h-[48px] items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus ${className}`}
    >
      <span className="relative pb-2 text-[16px] uppercase tracking-[0.0625em] text-ora-parchment">
        {children}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-ora-champagne transition-transform duration-ora ease-ora group-hover:scale-x-[1.06]"
        />
      </span>
      <ChampagneArrow className="-mt-2 transition-transform duration-ora ease-ora group-hover:translate-x-1" />
    </Tag>
  );
}

/**
 * Frame 06's greeting and scripture (node 46:38): Instrument Serif 16px, 1.55px tracking, parchment.
 * The text comes from studio settings at runtime (see SEASONAL_NOTE in content.js); an empty or
 * disabled note renders nothing.
 */
export function SeasonalNote({ note, className = "" }) {
  if (!note?.enabled || !(note.greeting || note.verse)) return null;
  return (
    <aside
      aria-label="Seasonal greeting"
      className={`font-ora-note leading-[1.3] tracking-[0.09em] text-ora-parchment/80 ${className}`}
    >
      {note.greeting ? <p className="text-[16.5px] uppercase [text-wrap:balance] lg:text-[18px]">{note.greeting}</p> : null}
      {note.verse ? (
        <p className={`text-[16px] [text-wrap:pretty] lg:text-[17.5px] lg:[text-wrap:balance] ${note.greeting ? "mt-[1.1em]" : ""}`}>
          {note.reference ? <span>{note.reference}: </span> : null}
          <q className="italic">{note.verse}</q>
        </p>
      ) : null}
    </aside>
  );
}

/**
 * Frame 06's lower bar (nodes 46:48–72), carrying the intake's three chapters: tracked caps,
 * champagne italic numerals, 2px champagne rules between. A quiet footer to the hero, not navigation
 * chrome: it tells the visitor what the intake holds before they begin.
 */
const firstWord = (title) => title.split(" ")[0];
const restWords = (title) => title.split(" ").slice(1).join(" ");

export function StageBar({ stages }) {
  if (!stages?.length) return null;
  return (
    <div className="relative mt-auto border-t border-ora-cream/10 lg:border-0">
      <ol aria-label="The three chapters of your project intake" className="grid grid-cols-3 py-5 lg:py-7">
        {stages.map((stage, i) => (
          <li
            key={stage.key}
            className="ora-fade relative flex justify-center px-2 text-center"
            style={{ "--ora-i": 9 + i }}
          >
            {i > 0 ? (
              <span aria-hidden="true" className="absolute left-0 top-1/2 h-12 w-[2px] -translate-y-1/2 bg-ora-champagne/90 lg:h-[39px]" />
            ) : null}
            <span className="flex flex-col items-center gap-1.5 lg:flex-row lg:gap-4">
              <span className="font-ora-display text-[20px] italic leading-none text-ora-champagne lg:text-[24px]">
                {stage.numeral}
              </span>
              <span className="text-[12px] uppercase leading-[1.4] tracking-[0.12em] text-ora-cream lg:text-[clamp(13px,1.25vw,18px)] lg:tracking-[0.17em]">
                {/* Phones set every title on two lines, so the three stages sit level. */}
                {firstWord(stage.title)} <br className="lg:hidden" />
                {restWords(stage.title)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The opening frame: Frame 06's set and Rick on the left; on the right, one headline, one line on
 * what ORA does, one action and a quiet secondary link. Props only — copy comes from content.js,
 * actions from the page.
 */
export function LandingHero({ copy, seasonal, stages, exploreHref, onBegin, header, services, ctaStyle = "editorial" }) {
  return (
    <section
      aria-labelledby="ora-hook"
      className="relative isolate overflow-hidden bg-ora-base text-ora-parchment lg:min-h-[max(100svh,760px)]"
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

        <div className="mx-auto grid w-full max-w-ora flex-1 px-ora-gutter lg:grid-cols-[minmax(0,52.7%)_minmax(0,1fr)]">
          {/* Phones: room for Rick, with his credit at the bottom-left of the photograph. */}
          <div className="relative h-[min(52svh,420px)] lg:h-auto">
            {copy.credit ? (
              <p className="absolute bottom-3 left-0 font-ora-display text-[17px] italic text-ora-cream/60 lg:hidden">
                {copy.credit}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col pb-12 lg:pb-[14svh]">
            {/* Frame 06 sets the headline block a little above centre; the greeting sits low. */}
            <div className="flex flex-1 flex-col justify-center lg:pb-[8svh]">
              <h1 id="ora-hook" className="flex flex-col font-ora-display font-normal italic text-ora-parchment">
                {/* Frame 06's staggered pair: the lead line indented, the key line larger and set left. */}
                <span className="ora-rise block text-ora-hero-lead lg:pl-[clamp(40px,12.8vw,184px)]" style={{ "--ora-i": 0 }}>
                  {copy.headlineLead}
                </span>{" "}
                <span className="ora-rise block text-ora-hero-key" style={{ "--ora-i": 1 }}>
                  {copy.headlineKey}
                </span>
              </h1>

              <p
                className="ora-fade mt-7 max-w-[40ch] text-[16px] font-light leading-[1.65] text-ora-cream/85 sm:text-[17px] lg:mt-8"
                style={{ "--ora-i": 3 }}
              >
                {copy.service}
              </p>

              <div
                className="ora-fade mt-9 flex flex-col items-start gap-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-12"
                style={{ "--ora-i": 5 }}
              >
                {ctaStyle === "button" ? (
                  <PrimaryButton onClick={onBegin} className="w-full sm:w-auto sm:min-w-[260px]">
                    {copy.primaryCta}
                    <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
                  </PrimaryButton>
                ) : (
                  <EditorialAction onClick={onBegin}>{copy.primaryCta}</EditorialAction>
                )}
                <a
                  href={exploreHref}
                  className="inline-flex min-h-[44px] items-center text-[12px] uppercase tracking-ora-nav text-ora-cream/70 transition-colors hover:text-ora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
                >
                  {copy.secondaryCta}
                </a>
              </div>
              {services?.length ? (
                <ul
                  className="ora-fade mt-10 grid gap-6 border-t border-ora-line pt-6 sm:grid-cols-2"
                  style={{ "--ora-i": 6 }}
                >
                  {services.map((service) => (
                    <li key={service.name}>
                      <a
                        href={service.to}
                        className="group inline-flex min-h-[44px] items-center gap-3 text-[12.5px] uppercase tracking-ora-nav text-ora-cream transition-colors hover:text-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ora-focus"
                      >
                        {service.name}
                        <ChampagneArrow className="h-3 w-3 transition-transform duration-ora ease-ora group-hover:translate-x-1" />
                      </a>
                      <p className="mt-1 max-w-[34ch] text-[13px] font-light leading-relaxed text-ora-cream/70">
                        {service.lead}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <SeasonalNote
              note={seasonal}
              className="ora-fade mt-12 lg:absolute lg:bottom-[calc(96px+3.2%)] lg:left-[50.07%] lg:right-[1.6%] lg:mt-0 lg:max-w-[760px]"
            />
          </div>
        </div>

        <div className="mx-auto w-full max-w-ora px-ora-gutter lg:px-0">
          <StageBar stages={stages} />
        </div>
      </div>
    </section>
  );
}