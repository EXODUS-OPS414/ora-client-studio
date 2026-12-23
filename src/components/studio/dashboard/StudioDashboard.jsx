import { Link } from "@tanstack/react-router";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { DashboardKpis } from "@/components/studio/dashboard/DashboardKpis";
import { ActiveProjectRow } from "@/components/studio/dashboard/ActiveProjectRow";
import { ArtworkQueue } from "@/components/studio/dashboard/ArtworkQueue";
import { StageTrack } from "@/components/studio/dashboard/StageTrack";
import { ProjectKanban } from "@/components/studio/dashboard/ProjectKanban";
import { SyncDeadlinesButton } from "@/components/studio/dashboard/SyncDeadlinesButton";
import { BoardBullets, BoardHeading } from "@/components/studio/dashboard/BoardWriting";

export function StudioDashboard({ data, loading, error, onRefresh, onOpenFile, onReviewFile, onMove, busyId }) {
  const projects = data?.projects ?? [];
  const files = data?.files ?? [];

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <p className="font-marker text-[15px] uppercase tracking-[0.16em] text-muted-foreground">Studio dashboard</p>
          <h1 className="font-marker mt-1 text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.05]">Every active project, in one view.</h1>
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

      {error ? <p className="mb-3 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

      {/* The board: everything below is written on one white surface. */}
      <div className="border border-border bg-card px-4 py-6 shadow-[inset_0_0_90px_rgba(0,0,0,0.06)] sm:px-7 sm:py-8">
        {loading && !data ? (
          <div className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
            {[0, 1, 2, 3].map((key) => (
              <div key={key} className="h-[92px] animate-pulse bg-background" />
            ))}
          </div>
        ) : (
          <DashboardKpis kpis={data?.kpis ?? []} />
        )}

        {data?.linkReview?.length > 0 && (
          <aside className="mt-6 border-l-2 border-foreground pl-4 text-sm">
            <p>Review portal access · These projects were linked automatically. Verify the address with the client before sharing further details.</p>
            <div className="mt-2 flex flex-wrap gap-4">
              {data.linkReview.map((code) => (
                <Link key={code} to="/studio/projects/$code" params={{ code }} hash="client-account" className="underline underline-offset-4">
                  Review {code}
                </Link>
              ))}
            </div>
          </aside>
        )}
        {data?.followUps?.length > 0 && (
          <details className="mt-6 border-t border-border pt-4" open={data.followUps.some((item) => item.failed || item.overdue)}>
            <summary className="min-h-11 cursor-pointer text-sm font-medium">
              Follow-up · {data.followUps.length} open · {data.followUps.filter((item) => item.overdue).length} past due
            </summary>
            <ul className="max-h-80 divide-y divide-border overflow-y-auto">
              {data.followUps.map((item) => (
                <li key={item.code}>
                  <Link to="/studio/projects/$code" params={{ code: item.code }} className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-3 text-sm hover:underline">
                    <span>{item.code} · {item.stage}{item.callback ? " · Call requested" : ""}</span>
                    <span className={item.failed || item.overdue ? "font-medium text-destructive" : "text-muted-foreground"}>
                      {item.failed ? "Confirmation failed · " : ""}{item.overdue ? "Past due · " : ""}
                      {item.due ? new Date(item.due).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }) : "No due date"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
        {data?.inquiryReport && <InquiryReport report={data.inquiryReport} />}

        <div className="mt-10">
          <ProjectKanban projects={projects} loading={loading && !data} onMove={onMove} />
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.65fr_1fr] lg:items-start">
          <section aria-label="Active projects">
            <BoardHeading count={projects.length}>Active projects</BoardHeading>

            <div className="mt-2 border-t border-border/70">
              {loading && !data ? (
                <div>
                  {[0, 1, 2].map((key) => (
                    <div key={key} className="h-[104px] animate-pulse border-b border-border/70 bg-background" />
                  ))}
                </div>
              ) : projects.length === 0 ? (
                <p className="font-marker py-4 text-[19px] leading-[1.3] text-muted-foreground">
                  No active projects yet. Orders submitted from the studio site appear here once they enter production.
                </p>
              ) : (
                projects.map((project) => <ActiveProjectRow key={project.id} project={project} />)
              )}
            </div>

            {data?.studioCounts ? (
              <div className="mt-6">
                <p className="font-marker text-[17px] uppercase tracking-[0.14em] text-muted-foreground">Studio wide</p>
                <div className="mt-1.5">
                  <StageTrack counts={data.studioCounts} showLegend />
                </div>
              </div>
            ) : null}
          </section>

          <div className="space-y-10">
            <ArtworkQueue files={files} onOpen={onOpenFile} onReview={onReviewFile} busyId={busyId} />

            <section aria-label="How progress is counted">
              <BoardHeading>How progress is counted</BoardHeading>
              <BoardBullets
                className="mt-2"
                items={[
                  "Each item moves through studio, artwork prep, production, quality check and completion.",
                  "Open a project to move items forward.",
                  "The totals on this board update from those stages.",
                ]}
              />
            </section>
          </div>
        </div>
      </div>
      <div className="h-2 border-x border-b border-border bg-sand" aria-hidden="true" />
    </div>
  );
}
function InquiryReport({ report }) {
  const metrics = [
    ["Inquiries", report.total], ["Ready for quote review", report.ready],
    ["Quote sent", report.quoted], ["Quote approved", report.approved], ["Payment received", report.paid],
  ];
  return (
    <details className="mt-7 border-y border-border py-4">
      <summary className="cursor-pointer text-sm font-medium">
        Website inquiries · Last 30 days · {report.total} received
        {report.failed > 0 && <span className="ml-2 text-destructive"> · {report.failed} failed confirmations</span>}
      </summary>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {metrics.map(([label, value], index) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-xl tabular-nums">{value ?? "—"}
              {index > 0 && report.total > 0 && value != null && <small className="ml-2 text-xs">{Math.round(100 * value / report.total)}%</small>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Based on the latest 300 project records. Conversion percentages use all website inquiries in this group.
        Readiness reflects current qualification. Payments include deposits. Quote revisions count once.
        {report.quoted == null && " Quote data is incomplete. Refresh to retry."}
      </p>
      {report.campaigns?.length > 0 && (
        <section className="mt-5 border-t border-border pt-4">
          <h3 className="text-sm font-medium">Campaigns</h3>
          <p className="mt-1 text-xs text-muted-foreground">Source / medium / campaign when the brief began. Untagged includes older inquiries.</p>
          <ul className="mt-2 divide-y divide-border text-sm">
            {report.campaigns.map((group) => (
              <li key={group.label} className="flex flex-wrap justify-between gap-2 py-3">
                <span className="break-all">{group.label.split("/").join(" / ")}</span>
                <span className="tabular-nums">{group.total} received · {group.quoted ?? "—"} quoted · {group.approved ?? "—"} approved · {group.paid} paid</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {report.timing && (
        <div className="mt-4 border-t border-border pt-4 text-sm">
          <p className="tabular-nums">
            <strong>{report.timing.withinTarget} of {report.timing.measured}</strong> completed within 90 seconds
            {" · "}Median {Math.floor(report.timing.median / 60)}m {report.timing.median % 60}s
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Elapsed time for submitted forms includes pauses and resumed drafts. Test submissions may be included.
          </p>
        </div>
      )}
      {report.failed > 0 && <Link className="mt-3 inline-block text-sm underline" to="/studio/automations">Review delivery logs</Link>}
    </details>
  );
}
