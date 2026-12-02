import { useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, FileText, MailWarning, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { studioRetryNotification } from "@/lib/server-fns";
import { INVOLVEMENT_LABEL, PURPOSE_LABEL } from "@/lib/intakeOptions";
import { formatDate, formatDateTime } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ProjectControlPanel } from "@/components/studio/ProjectControlPanel";
import { ProjectTasks } from "@/components/studio/ProjectTasks";
import { ProjectActivity } from "@/components/studio/ProjectActivity";

export const Route = createFileRoute("/_authed/studio/projects/$code")({
  head: () => ({ meta: [{ title: "Project — ORA command centre" }] }),
  loader: async ({ params }) => {
    const projects = await base44.entities.Project.filter({ project_code: params.code });
    const project = projects[0];
    if (!project) return null;

    const [items, files, activities, tasks] = await Promise.all([
      base44.entities.ProjectLineItem.filter({ project_id: project.id }, { sort: "sort_order", limit: 50 }),
      base44.entities.ProjectFile.filter({ project_id: project.id }, { limit: 20 }),
      base44.entities.ProjectActivity.filter({ project_id: project.id }, { sort: "-created_date", limit: 40 }),
      base44.entities.StudioTask.filter({ project_id: project.id }, { sort: "-created_date", limit: 20 }),
    ]);

    const signedFiles = await Promise.all(
      (files.items ?? []).map(async (file) => {
        let url = "";
        try {
          const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: file.file_uri, expires_in: 900 });
          url = signed?.signed_url ?? "";
        } catch {
          url = "";
        }
        return { id: file.id, file_name: file.file_name, kind: file.kind, url };
      }),
    );

    return {
      project,
      items: items.items ?? [],
      files: signedFiles,
      activities: activities.items ?? [],
      tasks: tasks.items ?? [],
    };
  },
  component: StudioProjectPage,
});

function RetryNotification({ project }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const retry = async () => {
    setBusy(true);
    try {
      const result = await studioRetryNotification({
        data: { project_id: project.id, origin: window.location.origin },
      });
      if (result.status === "sent") {
        toast.success("Confirmation sent to the client");
      } else {
        toast.error(result.message || "Delivery failed — logged for review");
      }
      await router.invalidate();
    } catch (error) {
      toast.error(error?.message || "Could not send the confirmation");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border border-border bg-card p-4">
      <div className="flex items-start gap-2">
        <MailWarning className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div>
          <p className="text-[12px] font-medium">Confirmation email</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {project.email_status === "sent"
              ? "Delivered to the email provider."
              : project.email_status === "failed"
                ? "Not delivered. Retry once the address or email domain is confirmed."
                : "Pending."}
          </p>
          <button
            type="button"
            onClick={retry}
            disabled={busy}
            className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 border border-border px-3 text-[11.5px] transition-colors hover:border-foreground disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
            {busy ? "Sending…" : "Resend confirmation"}
          </button>
        </div>
      </div>
    </section>
  );
}

function StudioProjectPage() {
  const { user } = Route.useRouteContext();
  const data = Route.useLoaderData();

  if (!data) {
    return (
      <StudioShell user={user}>
        <div className="mx-auto max-w-[720px] px-5 py-16">
          <div className="border border-border bg-card p-8">
            <h1 className="font-display text-[26px]">Project not found.</h1>
            <Link
              to="/studio/inquiries"
              className="mt-5 inline-flex min-h-[42px] items-center bg-foreground px-4 text-[12px] text-primary-foreground"
            >
              Back to projects
            </Link>
          </div>
        </div>
      </StudioShell>
    );
  }

  const { project, items, files, activities, tasks } = data;

  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <Link
          to="/studio/inquiries"
          className="inline-flex min-h-[34px] items-center gap-2 text-[11.5px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All projects
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.22em] text-muted-foreground">{project.project_code}</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.6rem)] leading-tight tracking-[-0.01em]">
              {project.title}
            </h1>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Submitted {formatDateTime(project.submitted_at)}
              {project.intake_seconds ? ` · intake ${Math.round(project.intake_seconds / 60)} min` : ""}
              {project.priority && project.priority !== "normal" ? ` · ${project.priority} priority` : ""}
            </p>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-5">
            <section className="border border-border bg-card">
              <header className="border-b border-border px-4 py-3">
                <h2 className="text-[11px] uppercase tracking-[0.18em]">Client and brief</h2>
              </header>
              <dl className="grid gap-x-6 gap-y-3 px-4 py-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Client</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.client_name}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Organization</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.organization_name || "Individual"}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Email</dt>
                  <dd className="mt-0.5 break-all text-[12.5px]">{project.client_email}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Phone</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.client_phone || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Purpose</dt>
                  <dd className="mt-0.5 text-[12.5px]">{PURPOSE_LABEL[project.purpose] ?? project.purpose}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Involvement</dt>
                  <dd className="mt-0.5 text-[12.5px]">{INVOLVEMENT_LABEL[project.involvement] || "Not stated"}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Requested date</dt>
                  <dd className="mt-0.5 text-[12.5px]">
                    {formatDate(project.target_date) || "Flexible"}
                    {project.date_flexibility ? ` · ${project.date_flexibility}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Budget</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.budget_range || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Artwork</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.artwork_status || "Not stated"}</dd>
                </div>
                <div>
                  <dt className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Preferred contact</dt>
                  <dd className="mt-0.5 text-[12.5px]">{project.preferred_contact || "No preference"}</dd>
                </div>
              </dl>
              {project.client_summary ? (
                <div className="border-t border-border px-4 py-4">
                  <p className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Structured brief</p>
                  <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed">{project.client_summary}</p>
                </div>
              ) : null}
              {project.description ? (
                <div className="border-t border-border px-4 py-4">
                  <p className="text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Client description</p>
                  <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed">{project.description}</p>
                </div>
              ) : null}
            </section>

            {items.length ? (
              <section className="border border-border bg-card">
                <header className="border-b border-border px-4 py-3">
                  <h2 className="text-[11px] uppercase tracking-[0.18em]">Line items</h2>
                </header>
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-[12.5px]">{item.garment_category}</span>
                      <span className="text-[11.5px] text-muted-foreground">{item.quantity || "Quantity to confirm"}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="border border-border bg-card">
              <header className="border-b border-border px-4 py-3">
                <h2 className="text-[11px] uppercase tracking-[0.18em]">Files</h2>
              </header>
              {files.length ? (
                <ul className="divide-y divide-border">
                  {files.map((file) => (
                    <li key={file.id} className="px-4 py-3">
                      {file.url ? (
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-h-[30px] items-center gap-2 text-[12.5px] hover:text-muted-foreground"
                        >
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="truncate">{file.file_name}</span>
                        </a>
                      ) : (
                        <span className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                          <span className="truncate">{file.file_name} (link unavailable)</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-4 text-[12px] text-muted-foreground">No files attached.</p>
              )}
            </section>

            <ProjectActivity project={project} activities={activities} />
          </div>

          <div className="space-y-5">
            <ProjectControlPanel project={project} />
            <ProjectTasks project={project} tasks={tasks} />
            <RetryNotification project={project} />
          </div>
        </div>
      </div>
    </StudioShell>
  );
}