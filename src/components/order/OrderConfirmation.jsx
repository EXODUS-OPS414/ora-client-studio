import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";

export function OrderConfirmation({ result, isAuthenticated, onStartAnother }) {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <div className="border border-border bg-card p-6 sm:p-9">
        <span className="flex h-10 w-10 items-center justify-center border border-foreground">
          <Check className="h-4 w-4" aria-hidden="true" />
        </span>
        <h1 className="mt-5 font-display text-[clamp(1.9rem,4vw,2.7rem)] leading-tight tracking-[-0.01em]">
          Order received.
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          A person at the studio reviews every order. We reply within {result.response_hours} business hours,{" "}
          {result.business_hours}.
        </p>

        <div className="mt-7 border border-border bg-background p-5">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Order reference</p>
          <p className="mt-1.5 font-display text-[30px] leading-none tracking-[0.02em]">{result.project_code}</p>
          {result.email_status === "sent" ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
              A confirmation is on its way to your inbox.
            </p>
          ) : result.has_email === false ? (
            <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
              Your order and sizes are saved. The studio will call or text you on the number you left.
            </p>
          ) : (
            <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
              Your order is saved. Keep this reference — the studio will follow up directly.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {isAuthenticated ? (
            <Link
              to="/projects/$code"
              params={{ code: result.project_code }}
              className="inline-flex min-h-[50px] flex-1 items-center justify-between gap-3 bg-foreground px-5 text-[12px] uppercase tracking-[0.16em] text-primary-foreground transition-opacity hover:opacity-90"
            >
              View my order
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              to="/register"
              search={{ returnTo: "/projects" }}
              className="inline-flex min-h-[50px] flex-1 items-center justify-between gap-3 bg-foreground px-5 text-[12px] uppercase tracking-[0.16em] text-primary-foreground transition-opacity hover:opacity-90"
            >
              Save my sizes for next time
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <button
            type="button"
            onClick={onStartAnother}
            className="inline-flex min-h-[50px] flex-1 items-center justify-center border border-border px-5 text-[12px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            Start another order
          </button>
        </div>
      </div>
    </div>
  );
}