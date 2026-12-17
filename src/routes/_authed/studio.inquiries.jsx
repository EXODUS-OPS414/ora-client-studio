import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, useRouterState } from "@tanstack/react-router";
import { Download, RefreshCw } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { PURPOSE_LABEL, STATUSES } from "@/lib/intakeOptions";
import { downloadCsv, formatDate, isOverdue, toCsv } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { QualificationBadge } from "@/components/studio/QualificationBadge";
import { QUALIFICATION_LABEL, QUALIFICATION_ORDER, QUALIFICATION_VALUES } from "@/features/intake/qualification";

const STATUS_VALUES = STATUSES.map((option) => option.value);

// Filters live in the URL, so a filtered list survives a refresh, can be shared, and is where
// "Back" returns to from a project.
export const Route = createFileRoute("/_authed/studio/inquiries")({
  validateSearch: (search) => ({
    status: STATUS_VALUES.includes(search.status) ? search.status : undefined,
    purpose: typeof search.purpose === "string" && PURPOSE_LABEL[search.purpose] ? search.purpose : undefined,
    qualification: QUALIFICATION_VALUES.includes(search.qualification) ? search.qualification : undefined,
    q: typeof search.q === "string" && search.q.trim() ? search.q.slice(0, 80) : undefined,
    // Archived projects leave the working list; this shows them (and only them).
    archived: search.archived === true || search.archived === "true" ? true : undefined,
  }),
  head: () => ({ meta: [{ title: "Projects — ORA command centre" }] }),
  component: StudioInquiriesPage,
});

export function StudioInquiriesPage() {
  const { user } = Route.useRouteContext();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const here = useRouterState({ select: (state) => state.location.href });
  const status = filters.status ?? "";
  const purpose = filters.purpose ?? "";
  const qualification = filters.qualification ?? "";
  const archived = !!filters.archived;
  const [search, setSearchText] = useState(filters.q ?? "");
  const setFilter = (patch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  const setStatus = (value) => setFilter({ status: value || undefined });
  const setPurpose = (value) => setFilter({ purpose: value || undefined });
  const setQualification = (value) => setFilter({ qualification: value || undefined });
  const setSearch = (value) => {
    setSearchText(value);
    setFilter({ q: value.trim() || undefined });
  };

  // Anywhere in the row opens the project; the row's own links and buttons keep their behaviour.
  const openProject = (event, project) => {
    if (event.target.closest?.("a,button")) return;
    navigate({ to: "/studio/projects/$code", params: { code: project.project_code }, search: { from: here } });
  };

  const load = useCallback(async () => {
    setLoading(true);
    const query = {};
    if (status) query.status = status;
    if (purpose) query.purpose = purpose;
    if (qualification) query.qualification = qualification;
    const page = await base44.entities.Project.filter(query, { sort: "-created_date", limit: 200 });
    setProjects(Array.isArray(page) ? page : (page.items ?? []));
    setLoading(false);
  }, [status, purpose, qualification]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const inView = projects.filter((project) => !!project.archived_at === archived);
    if (!term) return inView;
    return inView.filter((project) =>
      [project.project_code, project.title, project.client_name, project.client_email, project.organization_name]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [projects, search, archived]);

  const exportCsv = () => {
    const csv = toCsv(filtered, [
      { label: "Reference", value: (row) => row.project_code },
      { label: "Project", value: (row) => row.title },
      { label: "Client", value: (row) => row.client_name },
      { label: "Organization", value: (row) => row.organization_name },
      { label: "Email", value: (row) => row.client_email },
      { label: "Purpose", value: (row) => PURPOSE_LABEL[row.purpose] ?? row.purpose },
      { label: "Status", value: (row) => row.status },
      { label: "Recommendation", value: (row) => QUALIFICATION_LABEL[row.qualification] ?? "" },
      { label: "Missing information", value: (row) => (row.qualification_missing ?? []).join("; ") },
      { label: "Owner", value: (row) => row.owner_email },
      { label: "Quantity", value: (row) => (row.quantity_exact ? String(row.quantity_exact) : row.quantity_range) },
      { label: "Requested date", value: (row) => row.target_date },
      { label: "Payment status", value: (row) => row.payment_status },
      { label: "Balance due", value: (row) => (row.balance_due ?? "") },
      { label: "Archived", value: (row) => (row.archived_at ? String(row.archived_at).slice(0, 10) : "") },
      { label: "Submitted", value: (row) => row.submitted_at },
      { label: "Next action", value: (row) => row.next_action },
    ]);
    downloadCsv(`ora-projects-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Projects</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
              Every project, one register.
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={load}
              className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <label className="sr-only" htmlFor="search">
            Search projects
          </label>
          <input
            id="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search reference, client, organization…"
            className="min-h-[44px] border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
          />
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="min-h-[44px] border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
          >
            <option value="">All statuses</option>
            {STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by purpose"
            value={purpose}
            onChange={(event) => setPurpose(event.target.value)}
            className="min-h-[44px] border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
          >
            <option value="">All purposes</option>
            {Object.entries(PURPOSE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by qualification"
            value={qualification}
            onChange={(event) => setQualification(event.target.value)}
            className="min-h-[44px] border border-border bg-card px-3 text-[13px] focus:border-foreground focus:outline-none"
          >
            <option value="">All recommendations</option>
            {QUALIFICATION_ORDER.map((value) => (
              <option key={value} value={value}>
                {QUALIFICATION_LABEL[value]}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted-foreground">
            {loading ? "Loading…" : `${filtered.length} ${archived ? "archived " : ""}project${filtered.length === 1 ? "" : "s"}`}
          </p>
          <button
            type="button"
            onClick={() => setFilter({ archived: archived ? undefined : true })}
            aria-pressed={archived}
            className="inline-flex min-h-[36px] items-center border border-border px-3 text-[11.5px] transition-colors hover:border-foreground aria-pressed:border-foreground"
          >
            {archived ? "Back to active projects" : "Show archived"}
          </button>
        </div>

        <div className="mt-3 overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                <th className="px-4 py-3 font-medium">Reference</th>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Client</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Recommendation</th>
                <th className="px-4 py-3 font-medium">Requested</th>
                <th className="px-4 py-3 font-medium">Next action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((project) => (
                <tr
                  key={project.id}
                  onClick={(event) => openProject(event, project)}
                  className="cursor-pointer border-b border-border last:border-b-0 hover:bg-background/60"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-[11.5px] text-muted-foreground">
                    <Link
                      to="/studio/projects/$code"
                      params={{ code: project.project_code }}
                      search={{ from: here }}
                      tabIndex={-1}
                      className="underline decoration-transparent underline-offset-4 hover:text-foreground hover:decoration-foreground"
                    >
                      {project.project_code}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to="/studio/projects/$code"
                      params={{ code: project.project_code }}
                      search={{ from: here }}
                      className="text-[12.5px] font-medium underline decoration-transparent underline-offset-4 transition hover:decoration-foreground"
                    >
                      {project.title}
                    </Link>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {PURPOSE_LABEL[project.purpose] ?? project.purpose}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[12px]">{project.client_name}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {project.organization_name || project.client_email || project.client_phone}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={project.status} />
                  </td>
                  <td className="px-4 py-3">
                    {project.qualification ? (
                      <>
                        <QualificationBadge value={project.qualification} />
                        {project.qualification_missing?.length ? (
                          <p className="mt-1 text-[10.5px] text-muted-foreground">
                            Missing: {project.qualification_missing.length}
                          </p>
                        ) : null}
                        {project.qualification_override_reason ? (
                          <p className="mt-1 text-[10.5px] text-muted-foreground">Overridden</p>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[11.5px]">
                    {formatDate(project.target_date) || "Flexible"}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[11.5px]">{project.next_action || "—"}</p>
                    {project.next_action_due ? (
                      <p
                        className={`mt-0.5 text-[10.5px] ${
                          isOverdue(project.next_action_due) ? "text-destructive" : "text-muted-foreground"
                        }`}
                      >
                        {isOverdue(project.next_action_due) ? "Overdue · " : "Due "}
                        {formatDate(project.next_action_due)}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[12.5px] text-muted-foreground">
                    No projects match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </StudioShell>
  );
}