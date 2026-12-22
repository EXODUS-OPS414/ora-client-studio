/**
 * The one decision the intake must never make for the visitor: whether an incoming service link
 * continues the project already in progress or starts a new one. Nothing is cleared until a button
 * is pressed, and both options name the actual service they would keep or start.
 */
export function DraftDecision({ previousLabel, requestedLabel, onContinue, onStartNew }) {
  return (
    <div role="group" aria-labelledby="draft-decision" className="mb-10 border-y border-ora-line py-5">
      <p id="draft-decision" className="text-[16px] font-light leading-snug text-ora-text">
        You have a project in progress.
      </p>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex min-h-[48px] items-center justify-center rounded-ora-button bg-ora-champagne px-5 text-[12.5px] font-medium uppercase tracking-ora-label text-ora-on-champagne transition-colors duration-ora-fast hover:bg-[hsl(35_35%_31%)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
        >
          Continue {previousLabel} project
        </button>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex min-h-[48px] items-center justify-center rounded-ora-button border border-ora-line-strong px-5 text-[12.5px] uppercase tracking-ora-label text-ora-text transition-colors hover:border-ora-champagne focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
        >
          Start a new {requestedLabel} project
        </button>
      </div>
    </div>
  );
}