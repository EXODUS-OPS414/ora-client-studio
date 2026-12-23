import { SERVICE_IMAGERY } from "@/components/public/service-imagery";
import { createFileRoute } from "@tanstack/react-router";
import { ServiceDetail } from "@/components/public/ServiceDetail";
import { SERVICES } from "@/components/public/navigation";

export const Route = createFileRoute("/services/branded-apparel")({
  head: () => ({
    meta: [
      { title: `${SERVICES.branded.name} — ORA Collective Studios` },
      { name: "description", content: SERVICES.branded.sentence },
      { name: "theme-color", content: "#F6F4ED" },
      { property: "og:image", content: SERVICE_IMAGERY.branded.detail.src },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: `${SERVICES.branded.name} — ORA Collective Studios` },
      { property: "og:description", content: SERVICES.branded.sentence },
    ],
  }),
  component: BrandedApparelPage,
});

function BrandedApparelPage() {
  return <ServiceDetail serviceKey="branded" />;
}