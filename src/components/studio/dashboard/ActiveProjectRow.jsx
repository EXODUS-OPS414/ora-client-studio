import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Paperclip } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StageTrack } from "@/components/studio/dashboard/StageTrack";
import { formatDate } from "@/lib/format";
import { deadlineOf } from "@/lib/deadline";

export function ActiveProjectRow({ project }) {
  const counts = project.counts ?? {};
  const deadline = project.deadline ?? deadlineOf(project);

  return (
    <Link
      to="/studio/production/$code"
      params={{ code: project.project_code }}
      className="block border-b border-border px-4 py-4 transition-colors last:border-b-0 hover:bg-background"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-marker truncate text-[21px] leading-tight">{project.title}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {project.project_code} · {project.client_name}
            {project.organization_name ? ` · ${project.organization_name}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {project.pending_files ? (
            <span className="inline-flex items-center gap-1 border border-[#B98A2F]/40 px-2 py-1 text-[10.5px] uppercase tracking-[0.1em] text-[#8A6520]">
              <Paperclip className="h-3 w-3" aria-hidden="true" />
              {project.pending_files} to review
            </span>
          ) : null}
          <StatusBadge status={project.status} />
          <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <StageTrack counts={counts} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground sm:justify-end">
          <span>
            <span className="text-foreground tabular-nums">{counts.in_studio ?? 0}</span> in studio
          </span>
          <span>
            <span className="text-foreground tabular-nums">{counts.in_production ?? 0}</span> in production
          </span>
          <span>
            <span className="text-foreground tabular-nums">{counts.completed ?? 0}</span> completed
          </span>
          <span className="tabular-nums">{counts.total ?? 0} units</span>
        </div>
      </div>

      <p className="mt-2 text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
        {deadline ? `${deadline.label} ${formatDate(deadline.day)}` : "No date set"}
        {deadline && deadline.kind !== "promised" ? ` (${deadline.note.toLowerCase()})` : ""}
        {project.assignees?.length ? ` · ${project.assignees.join(", ")}` : " · Unassigned"}
      </p>
    </Link>
  );
}