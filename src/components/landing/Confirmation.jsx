import { MessageStudio } from "@/components/public/MessageStudio";
import { forwardRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Eyebrow, outlineAction } from "@/components/landing/primitives";
import { NEXT_STEP_COPY } from "@/features/intake/qualification";

/** Shown in place of the chapters once the studio has the project. */
export const Confirmation = forwardRef(function Confirmation(
  { result, accountAction, exploreHref, onStartAnother },
  ref,
) {
  const [copyStatus, setCopyStatus] = useState("");
  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(result.project_code);
      setCopyStatus("Reference copied");
    } catch {
      setCopyStatus("Select the reference above to copy it.");
    }
  };
  const byEmail = result.contact_kind === "email";
  const nextStep = NEXT_STEP_COPY[result.next_step] ?? NEXT_STEP_COPY.production;
  const steps = [
    {
      title: "A person reads it",
      body: `We aim to reply within ${result.response_hours} business hours. Studio hours are ${result.business_hours}.`,
    },
    { title: result.reply_by_phone || !byEmail ? "We’ll call you" : "We’ll reply by email", body: nextStep.body },
  ];

  return (
    <div role="status">
      <div className="flex items-center gap-4">
        <span aria-hidden="true" className="h-[2px] w-12 bg-ora-champagne" />
        <Eyebrow>{result.duplicate ? "Already received" : "Sent to the studio"}</Eyebrow>
      </div>
      <h2
        ref={ref}
        tabIndex={-1}
        className="mt-6 max-w-[24ch] font-ora-display text-ora-chapter font-medium text-ora-text [text-wrap:balance] focus:outline-none"
      >
        {result.duplicate ? "We already have this request." : "Your project has been received."}
      </h2>
      <p className="mt-4 max-w-[42ch] text-[16px] font-light leading-relaxed text-ora-text/90">
        {result.duplicate ? "Use your original reference below. No second project was created." : "Thank you for sharing your vision with ORA."}
      </p>

      <div className="mt-10 grid gap-6 rounded-ora-field border border-ora-line bg-ora-panel p-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10 sm:p-8">
        <div>
          <Eyebrow>Project reference</Eyebrow>
          <p className="mt-3 font-ora-display select-all text-[clamp(1.4rem,6vw,2.3rem)] [overflow-wrap:anywhere] font-medium leading-none tracking-[0.02em] text-ora-text">
            {result.project_code}
          </p>
          <button type="button" className="min-h-11 text-sm underline underline-offset-4" onClick={copyReference}>
            Copy reference
          </button>
          <span className="block max-w-[22ch] text-sm" role="status">{copyStatus}</span>
        </div>
        <div className="self-end text-[14px] font-light leading-relaxed text-ora-text/90">
          {byEmail
            ? result.email_status === "sent"
              ? result.duplicate
                ? "Your original confirmation email contains the project link."
                : result.portal_ready
                ? "A confirmation with this reference is on its way to your inbox."
                : "Open the link in your confirmation email and sign in or create an account with that same address to view your project."
              : result.email_status === "failed"
                ? "Your request is saved, but the confirmation email didn’t go through. Keep your reference and contact us if you need a new link."
                : "Your request is saved. Keep this reference while we process your confirmation."
            : "Keep this reference handy for our call."}
          {byEmail && (
            <MessageStudio projectCode={result.project_code} className="block min-h-11 text-left underline underline-offset-4">
              {result.email_status === "failed" ? "Contact ORA about this request" : "Missing the email? Message ORA"}
            </MessageStudio>
          )}
        </div>
      </div>

      <div className="mt-10 border-t border-ora-line pt-6">
        <Eyebrow>What happens next</Eyebrow>
        <p className="mt-3 max-w-[34ch] font-ora-display text-[26px] font-medium leading-tight text-ora-text">
          {nextStep.title}
        </p>
      </div>

      <ol className="mt-6 grid gap-8 md:grid-cols-2 md:gap-6">
        {steps.map((step, i) => (
          <li key={step.title} className="border-t border-ora-line pt-5">
            <span className="text-[12px] tabular-nums tracking-ora-wide text-ora-champagne">0{i + 1}</span>
            <p className="mt-3 font-ora-display text-[24px] font-medium leading-tight">{step.title}</p>
            <p className="mt-2 text-[14px] font-light leading-relaxed text-ora-muted">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {accountAction}
        <a href={exploreHref} className={outlineAction}>
          Explore our studio
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={onStartAnother}
          className="min-h-[44px] text-[12.5px] uppercase tracking-ora-label text-ora-muted underline decoration-ora-line-strong underline-offset-[6px] hover:text-ora-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus sm:ml-auto"
        >
          Start another project
        </button>
      </div>
    </div>
  );
});