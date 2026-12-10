import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

const lanes = [
  {
    title: "Custom apparel and merchandise",
    body: "Uniforms, corporate apparel, school and church programs, event merchandise and branded products — sourced, designed, decorated and delivered.",
  },
  {
    title: "Apparel development and production",
    body: "Original garment concepts taken through creative direction, material sourcing, sampling and accountable production management.",
  },
];

const steps = [
  { n: "01", t: "Tell us what you envision", d: "A four-stage intake. Two minutes, no account, no apparel expertise required." },
  { n: "02", t: "We scope and quote", d: "Garment selection, decoration and pricing reviewed by the studio." },
  { n: "03", t: "You approve", d: "Specifications and artwork approved before anything is produced." },
  { n: "04", t: "We produce and deliver", d: "Production coordinated, inspected and delivered against the confirmed date." },
];

export function HomeLower() {
  return (
    <section className="mx-auto max-w-[1240px] px-5 py-14 sm:py-16 lg:px-8">
      <div className="grid gap-10 border-t border-border pt-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-border">
        <div id="lanes" className="md:pr-8">
          <p className="label-eyebrow">Service lanes</p>
          <h2 className="mt-4 font-display text-[30px] leading-tight tracking-[-0.01em]">Two lanes, one studio.</h2>
          <ul className="mt-6 space-y-5">
            {lanes.map((lane) => (
              <li key={lane.title}>
                <p className="text-[13px] font-semibold text-foreground">{lane.title}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{lane.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <div id="process" className="md:px-8">
          <p className="label-eyebrow">How it works</p>
          <h2 className="mt-4 font-display text-[30px] leading-tight tracking-[-0.01em]">Quiet process, clear answers.</h2>
          <ol className="mt-6 space-y-4">
            {steps.map((step) => (
              <li key={step.n} className="flex gap-4">
                <span className="mt-0.5 text-[11px] tabular-nums tracking-[0.14em] text-muted-foreground">{step.n}</span>
                <div>
                  <p className="text-[13px] font-medium text-foreground">{step.t}</p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{step.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div id="studio" className="md:pl-8">
          <p className="label-eyebrow">Client portal</p>
          <h2 className="mt-4 font-display text-[30px] leading-tight tracking-[-0.01em]">Your project, in one place.</h2>
          <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
            Status, next actions, artwork and delivery dates — with the studio one message away. Sign in with the
            email you used to submit your project.
          </p>
          <div className="mt-6 space-y-2">
            <Link
              to="/projects"
              className="flex min-h-[48px] items-center justify-between gap-3 border border-border bg-card px-4 text-[13px] transition-colors hover:border-foreground/40"
            >
              Access my projects
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/" hash="begin"
              search={{ purpose: "reorder" }}
              className="flex min-h-[48px] items-center justify-between gap-3 border border-border bg-card px-4 text-[13px] transition-colors hover:border-foreground/40"
            >
              Reorder a previous project
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/" hash="begin"
              search={{ purpose: "guidance" }}
              className="flex min-h-[48px] items-center justify-between gap-3 border border-border bg-card px-4 text-[13px] transition-colors hover:border-foreground/40"
            >
              Talk to a person at the studio
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}