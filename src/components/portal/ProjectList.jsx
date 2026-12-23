import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { CLIENT_MILESTONES } from "@/lib/intakeOptions";
import { formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ReorderButton } from "@/components/workflow/ReorderButton";

export function ProjectList({ projects, email }) {
  return (
    <div className="mx-auto max-w-[1100px] px-5 py-10 sm:py-14 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="label-eyebrow">Client portal</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4vw,2.9rem)] leading-tight tracking-[-0.01em]">
            {projects.length ? <>My <em>projects.</em></> : "Your first project starts here."}
          </h1>
          {email ? <p className="mt-2 text-[12.5px] text-muted-foreground">Confirmed projects for {email}</p> : null}
        </div>
        <Link
          to="/" hash="begin"
          className="inline-flex min-h-[48px] items-center gap-2 bg-foreground px-5 text-[13px] font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          Begin a project
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {projects.length > 0 && (
        <p className="mt-5 max-w-xl text-sm text-muted-foreground">
          Missing a project? Open the link in its confirmation email while signed in with the address you used.
        </p>
      )}
      {projects.length === 0 ? (
        <div className="mt-10 border border-border bg-card p-8">
          <h2 className="font-display text-[24px] leading-tight">No confirmed projects yet.</h2>
          <p className="mt-3 max-w-lg text-[13px] leading-relaxed text-muted-foreground">
            If you submitted while signed out, open the link in your confirmation email and sign in with that address.
            If the link expired or a colleague submitted for you, contact the studio with your project reference.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              to="/" hash="begin"
              className="inline-flex min-h-[46px] items-center bg-foreground px-5 text-[12.5px] text-primary-foreground"
            >
              Begin a project
            </Link>
            <Link
              to="/"
              hash="studio"
              className="inline-flex min-h-[46px] items-center border border-border px-5 text-[12.5px] transition-colors hover:border-foreground"
            >
              Contact the studio
            </Link>
          </div>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {projects.map((project) => {
            const milestoneIndex = Math.max(
              0,
              CLIENT_MILESTONES.findIndex((milestone) => milestone.statuses.includes(project.status)),
            );
            return (
              <li key={project.id} className="transition-colors hover:bg-pub-plane">
                <Link
                  to="/projects/$code"
                  params={{ code: project.project_code }}
                  search={project.action ? { tab: project.action.tab } : {}}
                  className="block px-3 py-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[10.5px] uppercase tracking-[0.2em] text-muted-foreground">
                        {project.project_code}
                      </p>
                      <h2 className="mt-1.5 font-ora-display text-[30px] leading-snug">{project.title}</h2>
                    </div>
                    <StatusBadge status={project.status} />
                  </div>
                  <dl className="mt-4 grid gap-3 text-[12px] sm:grid-cols-3">
                    <div>
                      <dt className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Next step</dt>
                      <dd className={`mt-1 ${project.action ? "font-medium text-foreground" : "text-foreground"}`}>
                        {project.action ? project.action.label : ["completed", "cancelled"].includes(project.status) ? "None" : "With the studio"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">Requested date</dt>
                      <dd className="mt-1 text-foreground">{formatDate(project.target_date) || "Flexible"}</dd>
                    </div>
                    <div>
                      <dt className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                        {project.confirmed_delivery ? "Confirmed delivery" : "Submitted"}
                      </dt>
                      <dd className="mt-1 text-foreground">
                        {formatDate(project.confirmed_delivery) || formatDate(project.submitted_at)}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex items-center gap-2">
                    {CLIENT_MILESTONES.map((milestone, index) => (
                      <span
                        key={milestone.key}
                        className={`h-0.5 flex-1 ${index <= milestoneIndex ? "bg-foreground" : "bg-border"}`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </Link>
                <div className="flex flex-wrap items-start justify-between gap-4 border-t border-border px-5 py-4">
                  {project.status === "completed" ? (
                    <ReorderButton projectId={project.id} label="Order this again" />
                  ) : (
                    <span />
                  )}
                  <Link
                    to="/projects/$code"
                    params={{ code: project.project_code }}
                    search={{ tab: "board" }}
                    className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
                  >
                    Open the whiteboard
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
