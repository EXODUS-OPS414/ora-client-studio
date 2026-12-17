import { Link } from "@tanstack/react-router";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { DashboardKpis } from "@/components/studio/dashboard/DashboardKpis";
import { ActiveProjectRow } from "@/components/studio/dashboard/ActiveProjectRow";
import { ArtworkQueue } from "@/components/studio/dashboard/ArtworkQueue";
import { StageTrack } from "@/components/studio/dashboard/StageTrack";
import { ProjectKanban } from "@/components/studio/dashboard/ProjectKanban";
import { SyncDeadlinesButton } from "@/components/studio/dashboard/SyncDeadlinesButton";

export function StudioDashboard({ data, loading, error, onRefresh, onOpenFile, onReviewFile, onMove, busyId }) {
  const projects = data?.projects ?? [];
  const files = data?.files ?? [];

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="label-eyebrow">Studio dashboard</p>
          <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight tracking-[-0.01em]">
            Every active project, in one view.
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <SyncDeadlinesButton />
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <Link
            to="/studio/whiteboard"
            className="inline-flex min-h-[40px] items-center gap-2 border border-border px-3 text-[12px] transition-colors hover:border-foreground"
          >
            Whiteboard
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

      <div className="mt-6">
        {loading && !data ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="h-[104px] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : (
          <DashboardKpis kpis={data?.kpis ?? []} />
        )}
      </div>

      <div className="mt-8">
        <ProjectKanban projects={projects} loading={loading && !data} onMove={onMove} />
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.65fr_1fr] lg:items-start">
        <section className="border border-border bg-card">
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h2 className="text-[11px] uppercase tracking-[0.18em]">Active projects</h2>
            <span className="text-[11px] tabular-nums text-muted-foreground">{projects.length}</span>
          </header>

          {loading && !data ? (
            <div className="space-y-px">
              {[0, 1, 2].map((key) => (
                <div key={key} className="h-[104px] animate-pulse border-b border-border bg-background" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <p className="px-4 py-6 text-[12px] leading-relaxed text-muted-foreground">
              No active projects yet. Orders submitted from the studio site appear here once they enter production.
            </p>
          ) : (
            <div>
              {projects.map((project) => (
                <ActiveProjectRow key={project.id} project={project} />
              ))}
            </div>
          )}

          {data?.studioCounts ? (
            <div className="border-t border-border px-4 py-4">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">Studio wide</p>
              <StageTrack counts={data.studioCounts} showLegend />
            </div>
          ) : null}
        </section>

        <div className="space-y-5">
          <ArtworkQueue files={files} onOpen={onOpenFile} onReview={onReviewFile} busyId={busyId} />
          <section className="border border-border bg-card p-4">
            <h2 className="text-[11px] uppercase tracking-[0.18em]">How progress is counted</h2>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
              Each item on a project moves through studio, artwork prep, production, quality check and completion.
              Open a project to move items forward — the dashboard totals update from those stages.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}