import { createFileRoute } from "@tanstack/react-router";
import { ActionLink } from "@/components/public/ActionLink";
import { PageIntro } from "@/components/public/PageIntro";
import { PublicShell } from "@/components/public/PublicShell";
import { ServiceColumn } from "@/components/public/ServiceColumn";
import { SERVICE_LIST } from "@/components/public/navigation";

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
        title="How would you like to start?"
        lead="Two paths, the same studio. One begins with a garment that already exists. The other begins with a garment we develop with you."
      />

      <div className="mx-auto w-full max-w-[1320px] px-[clamp(20px,4vw,60px)]">
        <div className="mt-[clamp(40px,6vw,72px)] grid gap-12 border-t border-pub-line pt-10 md:grid-cols-2 md:gap-16">
          {SERVICE_LIST.map((service, index) => (
            <ServiceColumn key={service.key} service={service} index={index} />
          ))}
        </div>

        <div className="mt-[clamp(40px,6vw,72px)] border-t border-pub-line pt-8">
          <p className="font-ora-display text-[clamp(24px,3vw,34px)] leading-[1.2]">Not sure which is right for you?</p>
          <p className="mt-3 max-w-[54ch] text-[15px] leading-[1.6] text-pub-muted">
            Both paths run through the same process. The difference is whether we start by choosing a garment or by
            developing one.
          </p>
          <ActionLink to="/process" className="mt-4">
            See how the process differs
          </ActionLink>
        </div>
      </div>
    </PublicShell>
  );
}