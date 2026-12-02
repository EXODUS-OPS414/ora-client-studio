import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { IntakeWizard } from "@/components/intake/IntakeWizard";

export const Route = createFileRoute("/begin")({
  head: () => ({
    meta: [
      { title: "Begin a project — ORA Collective Studios" },
      {
        name: "description",
        content:
          "A guided four-step project intake. Answer a few questions about what you have in mind and the studio takes it from there.",
      },
    ],
  }),
  component: BeginPage,
});

function BeginPage() {
  return (
    <SiteShell>
      <IntakeWizard />
    </SiteShell>
  );
}