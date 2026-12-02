import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, FileText, MessageSquare } from "lucide-react";
import { formatDate, formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StatusTracker } from "@/components/portal/StatusTracker";
import { ContactDialog } from "@/components/site/ContactDialog";

export function ProjectDetail({ data, email }) {
  const [contactOpen, setContactOpen] = useState(false);
  const { project, items, files, updates, brief, client_name } = data;

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 sm:py-12 lg:px-8">
      <Link
        to="/projects"
        className="inline-flex min-h-[36px] items-center gap-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All projects
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.22em] text-muted-foreground">{project.project_code}</p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-tight tracking-[-0.01em]">
            {project.title}
          </h1>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <StatusBadge status={project.status} />
          <button
            type="button"
            onClick={() => setContactOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3.5 text-[12px] transition-colors hover:border-foreground"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Message the studio
          </button>
        </div>
      </div>

      <div className="mt-6">
        <StatusTracker status={project.status} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          <section className="border border-border bg-card p-5">
            <p className="label-eyebrow">Next required action</p>
            <p className="mt-3 font-display text-[24px] leading-snug">{project.next_action || "With the studio"}</p>
            <p className="mt-2 text-[12px] text-muted-foreground">
              {project.next_action_due
                ? `Studio target: ${formatDate(project.next_action_due)}`
                : "The studio will update this as the project moves."}
            </p>
          </section>

          <section className="border border-border bg-card">
            <header className="border-b border-border px-5 py-3">
              <h2 className="text-[11px] uppercase tracking-[0.2em] text-foreground">Project brief</h2>
            </header>
            <div className="px-5 py-4">
              {brief ? (
                <dl className="space-y-2">
                  {brief.split("\n").map((line) => {
                    const [label, ...rest] = line.split(" — ");
                    return (
                      <div key={line} className="grid gap-1 sm:grid-cols-[150px_1fr] sm:gap-4">
                        <dt className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
                        <dd className="text-[13px] leading-relaxed text-foreground">{rest.join(" — ")}</dd>
                      </div>
                    );
                  })}
                </dl>
              ) : (
                <p className="text-[13px] text-muted-foreground">The studio is preparing your brief.</p>
              )}
            </div>
          </section>

          {items.length ? (
            <section className="border border-border bg-card">
              <header className="border-b border-border px-5 py-3">
                <h2 className="text-[11px] uppercase tracking-[0.2em] text-foreground">Garments</h2>
              </header>
              <ul className="divide-y divide-border">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <span className="text-[13px]">{item.garment_category}</span>
                    <span className="text-[12px] text-muted-foreground">{item.quantity || "Quantity to confirm"}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="border border-border bg-card">
            <header className="border-b border-border px-5 py-3">
              <h2 className="text-[11px] uppercase tracking-[0.2em] text-foreground">Updates</h2>
            </header>
            {updates.length ? (
              <ol className="divide-y divide-border">
                {updates.map((update) => (
                  <li key={update.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[13px] font-medium">{update.title}</p>
                      <p className="text-[11px] text-muted-foreground">{formatDateTime(update.created_date)}</p>
                    </div>
                    {update.body ? (
                      <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-muted-foreground">
                        {update.body}
                      </p>
                    ) : null}
                    {update.actor_name ? (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">— {update.actor_name}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-5 py-4 text-[12.5px] text-muted-foreground">No updates yet.</p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="border border-border bg-card p-5">
            <p className="label-eyebrow">Key dates</p>
            <dl className="mt-4 space-y-3 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Submitted</dt>
                <dd>{formatDate(project.submitted_at)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Requested</dt>
                <dd>{formatDate(project.target_date) || "Flexible"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Confirmed delivery</dt>
                <dd>{formatDate(project.confirmed_delivery) || "Not yet confirmed"}</dd>
              </div>
            </dl>
            <p className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
              Requested dates are not confirmed commitments. The studio confirms delivery once production capacity and
              supplier availability are verified.
            </p>
          </section>

          <section className="border border-border bg-card">
            <header className="border-b border-border px-5 py-3">
              <h2 className="text-[11px] uppercase tracking-[0.2em] text-foreground">Artwork and files</h2>
            </header>
            {files.length ? (
              <ul className="divide-y divide-border">
                {files.map((file) => (
                  <li key={file.id} className="px-5 py-3">
                    {file.url ? (
                      <a
                        href={file.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-[32px] items-center gap-2 text-[12.5px] transition-colors hover:text-muted-foreground"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{file.file_name}</span>
                      </a>
                    ) : (
                      <span className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
                        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{file.file_name}</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-[12.5px] text-muted-foreground">No files attached to this project.</p>
            )}
          </section>

          <section className="border border-border bg-card p-5">
            <p className="label-eyebrow">Your contact</p>
            <p className="mt-3 text-[13px]">{client_name}</p>
            <p className="text-[12px] text-muted-foreground">{email}</p>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Need to change something? Message the studio and it is attached to {project.project_code}.
            </p>
          </section>
        </aside>
      </div>

      <ContactDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        defaultName={client_name}
        defaultEmail={email}
        projectCode={project.project_code}
      />
    </div>
  );
}