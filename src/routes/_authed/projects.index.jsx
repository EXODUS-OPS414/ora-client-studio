import { createFileRoute } from "@tanstack/react-router";
import { getClientProjects } from "@/lib/workflow-fns";
import { PortalShell } from "@/components/portal/PortalShell";
import { ProjectList } from "@/components/portal/ProjectList";

export const Route = createFileRoute("/_authed/projects/")({
  head: () => ({ meta: [{ title: "My projects — ORA Collective Studios" }] }),
  loader: () => getClientProjects(),
  staleTime: 0,
  component: ProjectsPage,
});

function ProjectsPage() {
  const { projects, email } = Route.useLoaderData();
  return (
    <PortalShell email={email}>
      <ProjectList projects={projects} email={email} />
    </PortalShell>
  );
}
