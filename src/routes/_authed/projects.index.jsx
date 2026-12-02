import { createFileRoute } from "@tanstack/react-router";
import { getMyProjects } from "@/lib/server-fns";
import { PortalShell } from "@/components/portal/PortalShell";
import { ProjectList } from "@/components/portal/ProjectList";

export const Route = createFileRoute("/_authed/projects/")({
  head: () => ({ meta: [{ title: "My projects — ORA Collective Studios" }] }),
  loader: () => getMyProjects(),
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