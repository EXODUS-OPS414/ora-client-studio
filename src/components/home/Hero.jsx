import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ORA_LOGO_URL } from "@/components/site/Wordmark";
import { Image } from "@/components/ui/image";
import { PurposeStage } from "@/components/home/PurposeStage";

export function Hero() {
  return (
    <section className="border-b border-border">
      <div className="mx-auto grid max-w-[1480px] gap-0 px-0 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col justify-between px-[clamp(18px,4.2vw,68px)] py-12 sm:py-16 lg:py-20">
          <div>
            <div className="h-px w-full max-w-[520px] bg-foreground/70" />
            <p className="mt-4 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              ORA Collective Studios / Apparel development
            </p>

            <h1 className="mt-10 max-w-[13ch] font-display text-[clamp(2.9rem,6.4vw,5.1rem)] leading-[0.92] tracking-[-0.025em] text-foreground">
              Every creation begins with <span className="italic">an idea.</span>
            </h1>

            <p className="mt-8 max-w-[42ch] text-[15px] leading-[1.75] text-muted-foreground">
              Tell us what you envision. We'll guide you through the rest — a creative and production partner for
              brands, organizations and businesses that expect more than just apparel.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                to="/" hash="begin"
                className="group inline-flex min-h-[54px] items-center gap-10 bg-foreground px-5 text-[10px] uppercase tracking-[0.2em] text-primary-foreground transition-opacity hover:opacity-90"
              >
                Begin a project
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/projects"
                className="inline-flex min-h-[44px] items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-foreground underline decoration-border decoration-1 underline-offset-[6px] transition-colors hover:decoration-foreground"
              >
                My projects
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="mt-14 flex items-center gap-5 border-t border-border pt-6">
            <span aria-hidden="true" className="h-px w-12 bg-foreground/70" />
            <p className="text-[10px] uppercase tracking-[0.22em] text-foreground">
              The vision is yours. The process is ours.
            </p>
          </div>
        </div>

        <div className="relative min-h-[340px] bg-foreground sm:min-h-[420px] lg:min-h-[620px]">
          <div className="flex h-full flex-col justify-between px-8 py-8 sm:px-10 lg:px-12 lg:py-12">
            <p className="text-[9.5px] uppercase tracking-[0.24em] text-[#F2EBDD]/55">
              01 / The studio
            </p>
            <div className="flex flex-1 items-center justify-center py-8">
              <Image
                src={ORA_LOGO_URL}
                alt="ORA Collective Studios"
                fittingType="fit"
                className="h-24 w-auto opacity-95 sm:h-32 lg:h-40"
              />
            </div>
            <div className="flex flex-col gap-3 border-t border-[#F2EBDD]/25 pt-5 sm:flex-row sm:items-end sm:justify-between">
              <p className="max-w-[22ch] font-display text-[clamp(1.4rem,2.4vw,2rem)] leading-[1.1] text-[#F2EBDD]">
                Designed with intent. Delivered with care.
              </p>
              <Link
                to="/"
                hash="studio"
                className="shrink-0 text-[9.5px] uppercase tracking-[0.22em] text-[#F2EBDD]/70 transition-colors hover:text-[#F2EBDD]"
              >
                Inside ORA ↗
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div id="begin" className="border-t border-border">
        <div className="mx-auto grid max-w-[1480px] gap-8 px-[clamp(18px,4.2vw,68px)] py-12 lg:grid-cols-[0.62fr_1fr] lg:gap-16 lg:py-16">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Begin here</p>
            <h2 className="mt-4 font-display text-[clamp(1.8rem,3vw,2.6rem)] leading-[1.05] tracking-[-0.02em]">
              Two minutes to start. A person reads every request.
            </h2>
          </div>
          <PurposeStage />
        </div>
      </div>
    </section>
  );
}