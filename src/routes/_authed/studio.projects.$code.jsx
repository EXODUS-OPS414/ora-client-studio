import { useCallback, useEffect } from "react";
import { Link, createFileRoute, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { getStudioProject } from "@/lib/workflow-fns";
import { PROJECT_TABS, PROJECT_TAB_KEYS, QUEUES, safeStudioReturn } from "@/lib/workflow-model";
import { describeError } from "@/lib/useCommand";
import { formatDate, isOverdue } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Breadcrumbs, Button, ErrorNotice, TabLinks } from "@/components/workflow/ui";
import { ProjectProvider } from "@/components/studio/project/context";
import { primaryAction } from "@/components/studio/project/actions";
import { ActivityTab, OverviewTab } from "@/components/studio/project/OverviewTab";
import { QuotesTab } from "@/components/studio/project/QuotesTab";
import { FilesTab } from "@/components/studio/project/FilesTab";
import { ApprovalsTab } from "@/components/studio/project/ApprovalsTab";
import { CommunicationsTab } from "@/components/studio/project/CommunicationsTab";
import { ProductionTab } from "@/components/studio/project/ProductionTab";
import { PaymentsTab } from "@/components/studio/project/PaymentsTab";
import { ProjectBoard } from "@/components/workflow/ProjectBoard";

export const Route = createFileRoute("/_authed/studio/projects/$code")({
  validateSearch: (search) => ({
    tab: PROJECT_TAB_KEYS.includes(search.tab) ? search.tab : undefined,
    from: safeStudioReturn(search.from) || undefined,
    action: typeof search.action === "string" && /^[a-z_:0-9-]{1,90}$/i.test(search.action) ? search.action : undefined,
  }),
  loaderDeps: () => ({}),
  loader: ({ params }) => getStudioProject({ data: { code: params.code } }),
  staleTime: 15_000,
  head: ({ params }) => ({ meta: [{ title: `${params.code} — ORA command centre` }] }),
  component: StudioProjectPage,
  errorComponent: ProjectLoadError,
});

// Where "back" goes: the queue or list the user came from, else the Command Centre.
export function returnTarget(from) {
  const safe = safeStudioReturn(from);
  if (!safe) return { href: "/studio", label: "Command centre" };
  const queue = /^\/studio\/queues\/([a-z_]+)/.exec(safe)?.[1];
  if (queue && QUEUES[queue]) return { href: safe, label: QUEUES[queue].label };
  if (safe.startsWith("/studio/inquiries")) return { href: safe, label: "Projects" };
  if (safe.startsWith("/studio/dashboard")) return { href: safe, label: "Production board" };
  if (safe.startsWith("/studio/finance")) return { href: safe, label: "Finance" };
  return { href: safe, label: "Back" };
}

function BackLink({ from }) {
  const router = useRouter();
  const target = returnTarget(from);
  return (
    <a
      href={target.href}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        router.history.push(target.href);
      }}
      className="inline-flex min-h-[40px] items-center gap-2 text-[12px] text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
      Back to {target.label}
    </a>
  );
}

function ProjectLoadError({ error }) {
  const { user } = Route.useRouteContext();
  const router = useRouter();
  const described = describeError(error);
  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[720px] px-5 py-12">
        <ErrorNotice error={described} onRetry={() => router.invalidate()} />
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => router.invalidate()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again
          </Button>
          <Link to="/studio" className="inline-flex min-h-[44px] items-center border border-border px-4 text-[12.5px]">
            Command centre
          </Link>
        </div>
      </div>
    </StudioShell>
  );
}

export function StudioProjectPage() {
  const { user } = Route.useRouteContext();
  const view = Route.useLoaderData();
  const search = Route.useSearch();
  const { code } = Route.useParams();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const hash = useRouterState({ select: (s) => s.location.hash });
  const tab = search.tab ?? "overview";

  const reload = useCallback(() => router.invalidate(), [router]);
  const setOpenAction = useCallback(
    (action) => navigate({ search: (prev) => ({ ...prev, action: action || undefined }), replace: true, resetScroll: false }),
    [navigate],
  );

  // A link with #anchor (from a queue) lands on that item.
  useEffect(() => {
    if (!hash) return undefined;
    const el = document.getElementById(hash);
    if (!el) return undefined;
    el.scrollIntoView({ block: "start" });
    el.classList.add("ring-1", "ring-foreground");
    const timer = setTimeout(() => el.classList.remove("ring-1", "ring-foreground"), 2500);
    return () => clearTimeout(timer);
  }, [hash, tab, view]);

  // An open action form scrolls into view (deep link or the mobile action bar).
  useEffect(() => {
    if (!search.action) return;
    document.getElementById(`action-${search.action.replace(/:/g, "-")}`)?.scrollIntoView({ block: "center" });
  }, [search.action, tab]);

  if (!view) {
    return (
      <StudioShell user={user}>
        <div className="mx-auto max-w-[720px] px-5 py-16">
          <BackLink from={search.from} />
          <h1 className="mt-4 font-display text-[28px]">Project not found.</h1>
          <p className="mt-2 text-[13px] text-muted-foreground">There is no project with the reference “{code}”. Check the link, or find it in the project register.</p>
          <Link to="/studio/inquiries" className="mt-6 inline-flex min-h-[44px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground">
            Open the project register
          </Link>
        </div>
      </StudioShell>
    );
  }

  const { project } = view;
  const target = returnTarget(search.from);
  const primary = primaryAction(view);
  const tabLink = (key) => ({ to: "/studio/projects/$code", params: { code: project.project_code }, search: { from: search.from, tab: key === "overview" ? undefined : key } });
  const counts = {
    payments: view.finance && view.finance.approved_total > 0 && !view.finance.on_terms && view.finance.balance_due > 0 && ["quote_accepted", "quality_inspection", "delivery"].includes(project.status) ? 1 : 0,
    production: (view.issues ?? []).filter((i) => i.status === "open").length,
    files: view.files.filter((f) => f.uploaded_by_role !== "studio" && f.review_status !== "reviewed").length,
    approvals: view.approvals.filter((a) => a.status === "pending").length,
    communications:
      view.deliveries.filter((d) => d.status !== "sent").length +
      view.messages.filter((m) => m.status === "new").length +
      view.consultations.filter((c) => c.status === "required").length,
  };
  const goPrimary = () =>
    navigate({ search: (prev) => ({ ...prev, tab: primary.tab === "overview" ? undefined : primary.tab, action: primary.action }), resetScroll: false });

  return (
    <StudioShell user={user}>
      <ProjectProvider view={view} user={user} reload={reload} openAction={search.action ?? ""} setOpenAction={setOpenAction}>
        <div className="mx-auto max-w-[1180px] px-5 pb-28 pt-6 lg:px-8 lg:pb-10">
          <Breadcrumbs
            items={[
              { label: "Command centre", to: "/studio" },
              ...(target.href !== "/studio" ? [{ label: target.label, href: target.href }] : []),
              { label: project.project_code },
            ]}
          />
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
            <div className="min-w-0">
              <BackLink from={search.from} />
              <h1 className="mt-1 font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-tight tracking-[-0.01em]">{project.title}</h1>
              <p className="mt-1 text-[12px] text-muted-foreground">
                {project.project_code} · {project.client_name}
                {project.organization_name ? ` · ${project.organization_name}` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <StatusBadge status={project.status} />
                {project.next_action ? (
                  <span className={`text-[11.5px] ${isOverdue(project.next_action_due) ? "text-destructive" : "text-muted-foreground"}`}>
                    Next: {project.next_action}
                    {project.next_action_due ? ` · due ${formatDate(project.next_action_due)}` : ""}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <Button variant="secondary" onClick={reload} aria-label="Reload project">
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
              </Button>
              {primary ? <Button onClick={goPrimary}>{primary.label}</Button> : null}
            </div>
          </div>

          <div className="mt-4">
            <TabLinks tabs={PROJECT_TABS} current={tab} linkProps={tabLink} label="Project sections" counts={counts} />
          </div>

          <div className="mt-5">
            {tab === "overview" ? <OverviewTab /> : null}
            {tab === "whiteboard" ? (
              <ProjectBoard projectId={project.id} notes={view.board} studio draftPrefix={`studio:${user?.id}:${project.id}`} reload={reload} closed={false} />
            ) : null}
            {tab === "files" ? <FilesTab /> : null}
            {tab === "quotes" ? <QuotesTab /> : null}
            {tab === "payments" ? <PaymentsTab /> : null}
            {tab === "approvals" ? <ApprovalsTab /> : null}
            {tab === "production" ? <ProductionTab /> : null}
            {tab === "communications" ? <CommunicationsTab /> : null}
            {tab === "activity" ? <ActivityTab /> : null}
          </div>
        </div>

        {/* Mobile: the next step and the way back are always one tap away. */}
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-border bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
          <a
            href={target.href}
            onClick={(event) => {
              event.preventDefault();
              router.history.push(target.href);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 border border-border px-3 text-[12px]"
            aria-label={`Back to ${target.label}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </a>
          {primary ? (
            <Button className="flex-1" onClick={goPrimary}>
              {primary.label}
            </Button>
          ) : (
            <Link {...tabLink("overview")} hash="actions" className="inline-flex min-h-[44px] flex-1 items-center justify-center border border-border text-[12.5px]">
              All actions
            </Link>
          )}
        </div>
      </ProjectProvider>
    </StudioShell>
  );
}
