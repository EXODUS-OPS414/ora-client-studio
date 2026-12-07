import { forwardRef } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Eyebrow } from "@/components/landing/primitives";

/** Shown in place of the chapters once the studio has the project. */
export const Confirmation = forwardRef(function Confirmation(
  { firstName, result, accountAction, exploreHref, onStartAnother },
  ref,
) {
  const byEmail = result.contact_kind === "email";
  const steps = [
    {
      title: "A person reads it",
      body: `Someone at ORA reviews your project within ${result.response_hours} business hours — ${result.business_hours}.`,
    },
    {
      title: byEmail ? "We reply by email" : "We call or text you",
      body: "We'll confirm scope, ask anything we need, and suggest the right next step.",
    },
    { title: "Development begins", body: "Design, sourcing and production move forward with you at every approval." },
  ];

  return (
    <div className="border border-ora-sand bg-ora-white p-6 sm:p-10" role="status">
      <span className="flex h-11 w-11 items-center justify-center bg-ora-charcoal text-ora-cream">
        <Check className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 ref={ref} tabIndex={-1} className="mt-6 font-ora-display text-ora-chapter font-normal focus:outline-none">
        Thank you{firstName ? `, ${firstName}` : ""}. <span className="italic">Your vision is with the studio.</span>
      </h2>

      <div className="mt-8 grid gap-6 border-y border-ora-sand py-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10">
        <div>
          <Eyebrow className="text-ora-muted">Project reference</Eyebrow>
          <p className="mt-2 font-ora-display text-[34px] leading-none tracking-[0.02em]">{result.project_code}</p>
        </div>
        <p className="self-end text-[13px] leading-relaxed text-ora-muted">
          {byEmail
            ? result.email_status === "sent"
              ? "A confirmation with this reference is on its way to your inbox."
              : "Your project is saved. Our confirmation email didn't go through, so the studio will follow up with you directly."
            : "Keep this reference handy — we'll mention it when we call or text."}
        </p>
      </div>

      <ol className="mt-8 grid gap-6 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title}>
            <span className="font-ora-display text-[22px] italic text-ora-muted">0{i + 1}</span>
            <p className="mt-1 text-[14px] font-medium">{step.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ora-muted">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {accountAction}
        <a
          href={exploreHref}
          className="inline-flex min-h-[52px] items-center justify-between gap-6 border border-ora-charcoal px-5 text-[12px] font-medium uppercase tracking-[0.16em] transition-colors hover:bg-ora-charcoal hover:text-ora-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ora-focus"
        >
          Explore our studio
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={onStartAnother}
          className="min-h-[44px] text-[12px] text-ora-muted underline decoration-ora-sand underline-offset-4 hover:text-ora-text sm:ml-auto"
        >
          Start another project
        </button>
      </div>
    </div>
  );
});
