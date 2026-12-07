import { forwardRef } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "@/components/landing/primitives";

/** Desktop: a sticky table of contents. Completed chapters can be revisited. */
export function ChapterRail({ chapters, current, onJump }) {
  return (
    <nav aria-label="Intake chapters" className="hidden lg:block">
      <ol className="sticky top-10 space-y-1">
        {chapters.map((chapter, i) => {
          const state = i < current ? "done" : i === current ? "current" : "upcoming";
          return (
            <li key={chapter.key}>
              <button
                type="button"
                onClick={() => onJump(i)}
                aria-current={state === "current" ? "step" : undefined}
                className={cn(
                  "group relative flex w-full items-start gap-4 border-l py-4 pl-5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus",
                  state === "current" ? "border-ora-charcoal" : "border-ora-sand hover:border-ora-charcoal/40",
                )}
              >
                <span
                  className={cn(
                    "w-7 font-ora-display text-[26px] italic leading-none",
                    state === "upcoming" ? "text-ora-muted" : "text-ora-text",
                  )}
                >
                  {chapter.numeral}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-[14px] font-medium",
                      state === "upcoming" ? "text-ora-muted" : "text-ora-text",
                    )}
                  >
                    {chapter.title}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-ora-muted">{chapter.summary}</span>
                </span>
                {state === "done" ? (
                  <Check aria-label="Complete" className="mt-1 h-4 w-4 text-ora-text" strokeWidth={2} />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Mobile: a segmented progress bar with the chapter name. */
export function ChapterProgress({ chapters, current }) {
  return (
    <div className="lg:hidden">
      <p className="text-[12px] text-ora-muted">
        Chapter {current + 1} of {chapters.length}
      </p>
      <div
        role="progressbar"
        aria-label="Intake progress"
        aria-valuemin={1}
        aria-valuemax={chapters.length}
        aria-valuenow={current + 1}
        aria-valuetext={`Chapter ${current + 1} of ${chapters.length}: ${chapters[current].title}`}
        className="mt-2 grid grid-cols-3 gap-1.5"
      >
        {chapters.map((chapter, i) => (
          <span
            key={chapter.key}
            className={cn("h-[3px] transition-colors duration-ora", i <= current ? "bg-ora-charcoal" : "bg-ora-sand")}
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
      <Eyebrow className="text-ora-muted">Chapter {chapter.numeral}</Eyebrow>
      <h2
        ref={ref}
        tabIndex={-1}
        className="mt-3 font-ora-display text-ora-chapter font-normal text-ora-text focus:outline-none"
      >
        {chapter.title}
      </h2>
      {intro ? <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-ora-muted">{intro}</p> : null}
    </header>
  );
});

/** Section shell: the paper surface the intake lives on. */
export const IntakeStage = forwardRef(function IntakeStage({ rail, progress, status, children }, ref) {
  return (
    <section ref={ref} id="begin" aria-label="Begin a project" className="scroll-mt-0 bg-ora-paper text-ora-text">
      <div className="mx-auto max-w-ora px-ora-gutter pb-16 pt-12 sm:pt-16 lg:pb-24">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ora-sand pb-5">
          <Eyebrow className="text-ora-text">ORA / Begin a project</Eyebrow>
          <p className="text-[12px] text-ora-muted" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="mt-6 lg:hidden">{progress}</div>
        <div className="mt-8 grid gap-10 lg:mt-12 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[300px_minmax(0,1fr)]">
          {rail}
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </section>
  );
});

/** Back / continue controls. Sticky on small screens so the next step is always in reach. */
export function ActionBar({ children }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-ora-gutter mt-12 border-t border-ora-sand bg-ora-paper/95 px-ora-gutter py-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-6 sm:backdrop-blur-none">
      <div className="flex items-center justify-between gap-4">{children}</div>
    </div>
  );
}
