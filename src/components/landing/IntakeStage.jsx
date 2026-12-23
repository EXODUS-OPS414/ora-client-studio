import { forwardRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "@/components/landing/primitives";

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Desktop intake rail with chapter navigation and a summary of the active draft.
 */
export function ChapterRail({ chapters, current, onJump, kicker, footer, summary = [] }) {
  return (
    <div className="hidden lg:block">
      <div className="sticky top-8 flex flex-col">
        <Eyebrow>Project inquiry</Eyebrow>
        <p className="mt-5 font-ora-display text-[clamp(2.5rem,3.5vw,4rem)] leading-none tracking-[-0.04em]">{kicker}</p>
        <nav aria-label="Intake chapters" className="mt-8">
          <ol className="space-y-1">
            {chapters.map((chapter, i) => {
              const state = i < current ? "done" : i === current ? "current" : "upcoming";
              return (
                <li key={chapter.key}>
                  <button
                    type="button"
                    onClick={() => onJump(i)}
                    aria-current={state === "current" ? "step" : undefined}
                    className={cn(
                      "group relative flex w-full items-center gap-4 border-l-2 py-3.5 pl-5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus",
                      state === "current"
                        ? "border-ora-champagne"
                        : "border-ora-line hover:border-ora-champagne/50",
                    )}
                  >
                    <span
                      className={cn(
                        "w-8 font-ora-display text-[28px] italic leading-none",
                        state === "upcoming" ? "text-ora-muted" : "text-ora-champagne",
                      )}
                    >
                      {chapter.numeral}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-[12.5px] uppercase tracking-ora-label",
                          state === "upcoming" ? "text-ora-muted" : "text-ora-text",
                        )}
                      >
                        {chapter.title}
                      </span>
                      <span className="mt-1 block text-[12.5px] font-light text-ora-muted">{chapter.summary}</span>
                    </span>
                    {state === "done" ? (
                      <Check aria-label="Complete" className="h-4 w-4 text-ora-champagne" strokeWidth={2} />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
        {/* What has been answered so far, read from the draft itself as it is given. */}
        <div className="mt-8 border-t border-ora-line pt-5">
          <p className="text-[12px] uppercase tracking-[0.14em] text-ora-muted">Your project</p>
          {summary.length ? (
            <dl className="mt-3 space-y-2.5">
              {summary.map((row) => (
                <div key={row.label}>
                  <dt className="text-[12px] uppercase tracking-[0.1em] text-ora-muted">{row.label}</dt>
                  <dd className="mt-1 text-[14px] leading-snug text-ora-text">{row.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-[13px] font-light leading-snug text-ora-muted">
              Your selections will appear here.
            </p>
          )}
        </div>
        <p className="mt-6 text-[12px] uppercase tracking-[0.14em] text-ora-cream">{footer}</p>
      </div>
    </div>
  );
}

/** Frame 03 / 04 step count and champagne progress — on every screen size. */
export function ChapterProgress({ chapters, current }) {
  return (
    <div className="max-w-[640px]">
      {/* The chapter rail already names the steps on desktop, so the counter is for phones only. */}
      <p className="text-[13px] tabular-nums tracking-ora-wide text-ora-champagne lg:hidden" aria-hidden="true">
        {pad2(current + 1)}
        <span className="mx-3">/</span>
        {pad2(chapters.length)}
      </p>
      <div
        role="progressbar"
        aria-label="Intake progress"
        aria-valuemin={1}
        aria-valuemax={chapters.length}
        aria-valuenow={current + 1}
        aria-valuetext={`Chapter ${current + 1} of ${chapters.length}: ${chapters[current].title}`}
        className="mt-4 grid grid-cols-3 gap-2.5"
      >
        {chapters.map((chapter, i) => (
          <span
            key={chapter.key}
            className={cn(
              "h-[3px] transition-colors duration-ora-fast",
              i <= current ? "bg-ora-champagne" : "bg-ora-line",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** The chapter heading. Focus moves here on each chapter change so screen readers announce it. */
export const ChapterHeading = forwardRef(function ChapterHeading({ chapter, intro }, ref) {
  return (
    <header>
      <p className="font-ora-display text-[22px] italic text-ora-champagne">Chapter {chapter.numeral}</p>
      <h2
        ref={ref}
        tabIndex={-1}
        className="mt-1 font-ora-display text-ora-chapter font-medium text-ora-text [text-wrap:balance] focus:outline-none"
      >
        {chapter.title}
      </h2>
      {intro ? (
        <p className="mt-3 max-w-[48ch] text-[17px] font-normal leading-relaxed text-ora-text sm:text-[18px]">
          {intro}
        </p>
      ) : null}
    </header>
  );
});

/**
 * Section shell: Frame 03's two panels. The brand panel runs to the left edge of the
 * screen on desktop; phones get Frame 04's single espresso column.
 */
export const IntakeStage = forwardRef(function IntakeStage({ rail, progress, status, children, timing }, ref) {
  // overflow-x-clip trims the brand panel's full-bleed wash without creating a scroll container,
  // which would trap the sticky action bar on a phone.
  return (
    <section
      ref={ref}
      id="begin"
      aria-label="Begin a project"
      className="pub-tex pub-tex-paper relative scroll-mt-0 overflow-x-clip bg-ora-surface text-ora-text"
    >
      {/* The threshold: a limestone plinth under the steel seam. It steps the page down off the
          hero onto the form's paper, and on desktop it reads as one L with the chapter rail. */}
      <div aria-hidden="true" className="pub-tex pub-tex-concrete h-[clamp(16px,2.4vw,32px)] bg-ora-panel" />

      <div className="relative mx-auto grid max-w-ora lg:grid-cols-[minmax(300px,35%)_minmax(0,1fr)]">
        {/* The rail is the one limestone plane inside the form; the questions stay on clean paper. */}
        <div className="pub-tex-alt pub-tex-concrete relative hidden bg-ora-panel px-[clamp(24px,2.6vw,42px)] py-16 before:absolute before:inset-y-0 before:right-full before:w-[50vw] before:bg-ora-panel lg:block">
          {rail}
        </div>
        <div className="min-w-0 px-ora-gutter pb-14 pt-12 sm:pt-16 lg:px-[clamp(40px,6.2vw,96px)] lg:pb-24 lg:pt-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="w-full min-w-0 max-w-[640px] sm:flex-1">{progress}</div>
            <p className="text-[12px] font-light text-ora-muted" aria-live="polite">
              {status}
            </p>
          </div>
          <div className="mt-10 max-w-[880px] sm:mt-12">{children}</div>
          {timing ? (
            <p className="mt-10 text-[12px] uppercase tracking-[0.1em] text-ora-champagne lg:hidden">{timing}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
});

/**
 * Back / continue controls. Sticky on small screens so the next step is always in reach.
 * The reassurance line travels with the bar: phones show it above the button, where it was
 * previously hidden altogether.
 */
export function ActionBar({ children, note, sticky = true }) {
  return (
    <div style={sticky ? undefined : { position: "static" }} className="sticky bottom-0 z-20 -mx-ora-gutter mt-12 border-t border-ora-line bg-ora-surface/95 px-ora-gutter py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-ora-line sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-8 sm:backdrop-blur-none">
      {note ? <p className="mb-2 text-[12.5px] font-light text-ora-muted sm:hidden">{note}</p> : null}
      <div className="flex items-center justify-between gap-4">
        {note ? <span className="hidden text-[12.5px] font-light text-ora-muted sm:block">{note}</span> : null}
        {children}
      </div>
    </div>
  );
}

/** The brand panel without chapter navigation — for the confirmation and paused states. */
export function BrandPanel({ kicker, footer }) {
  return (
    <div className="hidden lg:block">
      <div className="sticky top-8 flex flex-col">
        <Eyebrow>Project inquiry</Eyebrow>
        <p className="mt-5 font-ora-display text-[clamp(2.5rem,3.5vw,4rem)] leading-none tracking-[-0.04em]">{kicker}</p>
        <p className="mt-8 border-t border-ora-line pt-6 text-[12px] uppercase tracking-[0.14em] text-ora-cream">
          {footer}
        </p>
      </div>
    </div>
  );
}
