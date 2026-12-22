import { Link, createFileRoute } from "@tanstack/react-router";
import { ActionLink } from "@/components/public/ActionLink";
import { DiagArrow } from "@/components/public/Arrow";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { ServiceColumn } from "@/components/public/ServiceColumn";
import { StartBand } from "@/components/public/StartBand";
import { SERVICE_LIST } from "@/components/public/navigation";
import { SERVICE_IMAGERY } from "@/components/public/service-imagery";

export const Route = createFileRoute("/services/")({
  head: () => ({
    meta: [
      { title: "Services — ORA Collective Studios" },
      {
        name: "description",
        content:
          "Branded Apparel starts with an existing garment. Custom Apparel develops an original one. Two paths, the same apparel design and production studio.",
      },
      { name: "theme-color", content: "#F6F4ED" },
      { property: "og:title", content: "Services — ORA Collective Studios" },
      { property: "og:description", content: "Start with an existing garment, or develop an original one." },
    ],
  }),
  component: ServicesPage,
});

function ServicesPage() {
  return (
    <PublicShell>
      <PageIntro
        eyebrow="Services"
        index="01"
        title={
          <>
            How would you like <em>to start?</em>
          </>
        }
        lead="Two paths, the same studio. One begins with a garment that already exists. The other begins with a garment we develop with you."
      />

      <div className="pub-frame">
        <div className="mt-[clamp(40px,6vw,72px)] grid gap-12 border-t border-pub-line pt-10 md:grid-cols-2 md:gap-16">
          {SERVICE_LIST.map((service, index) => (
            <ServiceColumn
              key={service.key}
              service={service}
              index={index}
              image={SERVICE_IMAGERY[service.key].comparison}
            />
          ))}
        </div>

        <div className="mt-[clamp(40px,6vw,72px)] grid gap-6 border-t border-pub-line pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16">
          <div>
            <p className="font-ora-display text-[clamp(1.7rem,3vw,2.6rem)] leading-[1.02] tracking-[-0.02em]">
              Not sure which is right for you?
            </p>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-[1.6] text-pub-muted">
              Both paths run through the same process. The difference is whether we start by choosing a garment or by
              developing one.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
            <Link
              to="/"
              hash="begin"
              search={{ service: "guide" }}
              className="inline-flex min-h-[48px] items-center gap-3 bg-pub-ink px-6 text-[12px] font-medium uppercase tracking-[0.16em] text-pub-canvas transition-colors hover:bg-[#3a2f26] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-pub-focus"
            >
              Help me choose
              <DiagArrow className="h-3.5 w-3.5" />
            </Link>
            <ActionLink to="/process">See how the process differs</ActionLink>
          </div>
        </div>
      </div>

      <div className="mt-[clamp(48px,7vw,96px)]">
        <StartBand
          title="Three simple steps to get started."
          body="Tell us what you envision, the quantity and the date you have in mind. No account, no apparel expertise required."
        />
      </div>
    </PublicShell>
  );
}