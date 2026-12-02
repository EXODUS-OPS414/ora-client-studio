import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { PurposeStage } from "@/components/home/PurposeStage";

export function Hero() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-12 sm:py-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between">
          <div>
            <p className="label-eyebrow">ORA Collective Studios — Ideation to Creation</p>
            <h1 className="mt-6 font-display text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.02em] text-foreground">
              Every creation
              <br />
              begins with
              <br />
              <span className="italic">an idea.</span>
            </h1>
            <p className="mt-7 max-w-[30ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              Tell us what you envision. We'll guide you through the rest.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                to="/begin"
                className="inline-flex min-h-[52px] items-center gap-3 bg-foreground px-6 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Begin a project
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/projects"
                className="inline-flex min-h-[44px] items-center text-[13px] text-foreground underline decoration-border underline-offset-[6px] transition-colors hover:decoration-foreground"
              >
                Access my projects
              </Link>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-5 text-[12px] text-muted-foreground">
            <Link
              to="/begin"
              search={{ purpose: "reorder" }}
              className="transition-colors hover:text-foreground"
            >
              Reorder a previous project
            </Link>
            <span aria-hidden="true" className="hidden h-3 w-px bg-border sm:block" />
            <Link to="/" hash="studio" className="transition-colors hover:text-foreground">
              Contact the studio
            </Link>
          </div>
        </div>

        <div className="lg:pt-1">
          <PurposeStage />
        </div>
      </div>
    </section>
  );
}