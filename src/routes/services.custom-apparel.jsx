import { SERVICE_IMAGERY } from "@/components/public/service-imagery";
import { createFileRoute } from "@tanstack/react-router";
import { ServiceDetail } from "@/components/public/ServiceDetail";
import { SERVICES } from "@/components/public/navigation";

export const Route = createFileRoute("/services/custom-apparel")({
  head: () => ({
    meta: [
      { title: `${SERVICES.custom.name} — ORA Collective Studios` },
      { name: "description", content: SERVICES.custom.sentence },
      { name: "theme-color", content: "#F6F4ED" },
      { property: "og:image", content: SERVICE_IMAGERY.custom.detail.src },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: `${SERVICES.custom.name} — ORA Collective Studios` },
      { property: "og:description", content: SERVICES.custom.sentence },
    ],
  }),
  component: CustomApparelPage,
});

function CustomApparelPage() {
  return <ServiceDetail serviceKey="custom" />;
}