import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check } from "lucide-react";

export function Submitted({ result, clientName, onStartAnother, isAuthenticated }) {
  return (
    <div className="mx-auto max-w-[720px] px-5 py-14 sm:py-20">
      <div className="border border-border bg-card p-6 sm:p-10">
        <span className="flex h-10 w-10 items-center justify-center border border-foreground">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
        <h1 className="mt-6 font-display text-[clamp(2rem,4vw,2.8rem)] leading-tight tracking-[-0.01em]">
          Your project is with the studio.
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground">
          Thank you, {clientName.split(" ")[0]}. A person at ORA Collective Studios reviews every inquiry — no automated
          queue.
        </p>

        <div className="mt-8 border border-border bg-background p-5">
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-muted-foreground">Project reference</p>
          <p className="mt-1.5 font-display text-[30px] leading-none tracking-[0.02em]">{result.project_code}</p>
          <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
            We reply within {result.response_hours} business hours, {result.business_hours}. Your requested date is not a
            confirmed commitment until the studio verifies production capacity.
          </p>
        </div>

        {result.email_status !== "sent" ? (
          <p className="mt-4 border border-border p-4 text-[12px] leading-relaxed text-muted-foreground">
            Your project is saved. The confirmation email could not be delivered, so the studio has been alerted to
            follow up with you directly. Keep your project reference above.
          </p>
        ) : (
          <p className="mt-4 text-[12px] leading-relaxed text-muted-foreground">
            A confirmation email is on its way with your project reference.
          </p>
        )}

        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          {isAuthenticated ? (
            <Link
              to="/projects/$code"
              params={{ code: result.project_code }}
              className="inline-flex min-h-[50px] flex-1 items-center justify-between gap-3 bg-foreground px-5 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Open my project
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/register"
              search={{ returnTo: "/projects" }}
              className="inline-flex min-h-[50px] flex-1 items-center justify-between gap-3 bg-foreground px-5 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Create an account to follow it
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            to="/projects"
            className="inline-flex min-h-[50px] flex-1 items-center justify-center border border-border px-5 text-[13px] transition-colors hover:border-foreground"
          >
            {isAuthenticated ? "All my projects" : "I already have an account"}
          </Link>
        </div>

        <button
          type="button"
          onClick={onStartAnother}
          className="mt-6 text-[12px] text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
        >
          Start another project
        </button>
      </div>
    </div>
  );
}