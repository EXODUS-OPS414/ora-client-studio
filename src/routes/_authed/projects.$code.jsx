import { createFileRoute, Link } from "@tanstack/react-router";
import { getMyProject } from "@/lib/server-fns";
import { PortalShell } from "@/components/portal/PortalShell";
import { ProjectDetail } from "@/components/portal/ProjectDetail";

export const Route = createFileRoute("/_authed/projects/$code")({
  head: () => ({ meta: [{ title: "Project — ORA Collective Studios" }] }),
  loader: ({ params }) => getMyProject({ data: { code: params.code } }),
  component: ProjectPage,
});

function ProjectPage() {
  const data = Route.useLoaderData();
  const { user } = Route.useRouteContext();

  if (!data) {
    return (
      <PortalShell>
        <div className="mx-auto max-w-[720px] px-5 py-16">
          <div className="border border-border bg-card p-8">
            <h1 className="font-display text-[28px]">We cannot find that project.</h1>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
              The reference may be mistyped, or the project belongs to a different email address.
            </p>
            <Link
              to="/projects"
              className="mt-6 inline-flex min-h-[44px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground"
            >
              Back to my projects
            </Link>
          </div>
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell email={user?.email}>
      <ProjectDetail data={data} email={user?.email} />
    </PortalShell>
  );
}