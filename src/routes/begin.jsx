import { createFileRoute } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { IntakeWizard } from "@/components/intake/IntakeWizard";

export const Route = createFileRoute("/begin")({
  validateSearch: (search) => ({
    purpose: typeof search.purpose === "string" ? search.purpose : undefined,
    involvement: typeof search.involvement === "string" ? search.involvement : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Begin a project — ORA Collective Studios" },
      {
        name: "description",
        content:
          "Tell us what you envision. Four short stages, no account required, and a person at the studio reviews every request.",
      },
    ],
  }),
  component: BeginPage,
});

function BeginPage() {
  const { purpose, involvement } = Route.useSearch();
  return (
    <SiteShell>
      <IntakeWizard initialPurpose={purpose} initialInvolvement={involvement} />
    </SiteShell>
  );
}