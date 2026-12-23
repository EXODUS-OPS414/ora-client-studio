import { BuyerQuestions } from "@/components/public/BuyerQuestions";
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
      { property: "og:image", content: SERVICE_IMAGERY.branded.comparison.src },
      { name: "twitter:card", content: "summary_large_image" },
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
        title={
          <>
            How would you like <em>to start?</em>
          </>
        }
        lead="Choose an existing piece to personalize, or develop a garment from the first pattern."
      />

      <div className="pub-frame">
        <div className="grid gap-10 md:grid-cols-2 md:gap-[2vw]">
          {SERVICE_LIST.map((service) => (
            <ServiceColumn
              key={service.key}
              service={service}
              image={SERVICE_IMAGERY[service.key].comparison}
            />
          ))}
        </div>

      </div>
      <div className="pub-tex pub-tex-concrete mt-12 bg-pub-plane">
        <div className="pub-frame grid gap-6 py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-16">
          <div>
            <p className="font-ora-display text-[clamp(1.7rem,3vw,2.6rem)] leading-[1.02] tracking-[-0.02em]">
              Not sure which is right for you?
            </p>
            <p className="mt-3 max-w-[52ch] text-[15px] leading-[1.6] text-pub-muted">
              Adding your logo to an existing garment? Choose Branded Apparel. Need a different fit or construction? Choose Custom Apparel.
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

      <BuyerQuestions />
      <StartBand title="What do you have in mind?" />
    </PublicShell>
  );
}
