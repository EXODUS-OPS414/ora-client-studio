import { useCallback } from "react";
import { createFileRoute, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { getClientProject } from "@/lib/workflow-fns";
import { CLIENT_TAB_KEYS } from "@/lib/workflow-model";
import { describeError } from "@/lib/useCommand";
import { PortalShell } from "@/components/portal/PortalShell";
import { ClientProject } from "@/components/portal/ClientProject";
import { Button, ErrorNotice, useLandOn } from "@/components/workflow/ui";

export const Route = createFileRoute("/_authed/projects/$code")({
  validateSearch: (search) => ({ tab: CLIENT_TAB_KEYS.includes(search.tab) ? search.tab : undefined }),
  loaderDeps: () => ({}),
  loader: ({ params }) => getClientProject({ data: { code: params.code } }),
  staleTime: 15_000,
  head: ({ params }) => ({ meta: [{ title: `${params.code} — ORA Collective Studios` }] }),
  component: ProjectPage,
  errorComponent: ProjectError,
});

function ProjectError({ error }) {
  const router = useRouter();
  return (
    <PortalShell>
      <div className="mx-auto max-w-[720px] px-5 py-16">
        <ErrorNotice error={describeError(error)} onRetry={() => router.invalidate()} />
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => router.invalidate()}>
            Try again
          </Button>
          <Link to="/projects" className="inline-flex min-h-[44px] items-center border border-border px-4 text-[12.5px]">
            My projects
          </Link>
        </div>
      </div>
    </PortalShell>
  );
}

function ProjectPage() {
  const view = Route.useLoaderData();
  const { user } = Route.useRouteContext();
  const { tab } = Route.useSearch();
  const router = useRouter();
  const reload = useCallback(() => router.invalidate(), [router]);
  const hash = useRouterState({ select: (s) => s.location.hash });
  useLandOn(hash, [tab, view]);

  if (!view) {
    return (
      <PortalShell>
        <div className="mx-auto max-w-[720px] px-5 py-16">
          <div className="border border-border bg-card p-8">
            <h1 className="font-display text-[28px]">We cannot find that project.</h1>
            <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
              The reference may be mistyped, or the project belongs to a different email address. You are signed in as {user?.email}.
            </p>
            <Link to="/projects" className="mt-6 inline-flex min-h-[44px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground">
              Back to my projects
            </Link>
          </div>
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell email={user?.email}>
      <ClientProject view={view} user={user} tab={tab ?? "overview"} reload={reload} />
    </PortalShell>
  );
}
