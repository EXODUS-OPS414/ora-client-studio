import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, RefreshCw } from "lucide-react";
import {
  addProductionItem,
  assignProductionMember,
  deleteProductionItem,
  getStudioProduction,
  reviewProjectFile,
  unassignProductionMember,
  updateProductionItem,
} from "@/lib/studio-fns";
import { formatDate } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { StageSummary } from "@/components/studio/production/StageSummary";
import { ProductionItemRow } from "@/components/studio/production/ProductionItemRow";
import { AddProductionItem } from "@/components/studio/production/AddProductionItem";
import { ProjectArtwork } from "@/components/studio/production/ProjectArtwork";
import { Assignees } from "@/components/studio/production/Assignees";

export const Route = createFileRoute("/_authed/studio/production/$code")({
  head: () => ({ meta: [{ title: "Production — ORA Collective Studios" }] }),
  // Where the back link returns: the project's Production tab when opened from there.
  validateSearch: (search) => ({ from: search.from === "project" ? "project" : undefined }),
  component: StudioProductionPage,
});

function StudioProductionPage() {
  const { code } = Route.useParams();
  const { from } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyFile, setBusyFile] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getStudioProduction({ data: { code } }));
      setError("");
    } catch (err) {
      setError(err?.message || "Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (work) => {
    setBusy(true);
    try {
      await work();
      await load();
    } catch (err) {
      setError(err?.message || "That change could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const openFile = (file) => {
    if (file.url) window.open(file.url, "_blank", "noopener,noreferrer");
  };

  const toggleReview = async (file) => {
    setBusyFile(file.id);
    try {
      await reviewProjectFile({ data: { id: file.id, reviewed: file.review_status !== "reviewed" } });
      await load();
    } catch (err) {
      setError(err?.message || "Could not update that file.");
    } finally {
      setBusyFile("");
    }
  };

  return (
    <StudioShell user={user} allowStaff>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {from === "project" ? (
            <Link
              to="/studio/projects/$code"
              params={{ code }}
              search={{ tab: "production" }}
              className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {code} · Production
            </Link>
          ) : (
            <Link
              to="/studio/dashboard"
              className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Production board
            </Link>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex min-h-[36px] items-center gap-2 border border-border px-3 text-[11.5px] transition-colors hover:border-foreground"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {error ? <p className="mt-4 border border-destructive/40 p-3 text-[12px] text-destructive">{error}</p> : null}

        {loading && !data ? (
          <div className="mt-6 space-y-3">
            {[0, 1, 2].map((key) => (
              <div key={key} className="h-[120px] animate-pulse border border-border bg-card" />
            ))}
          </div>
        ) : !data ? (
          <div className="mt-8 border border-border bg-card p-6">
            <h1 className="font-display text-[26px]">Project not available.</h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
              This project either does not exist or you are not assigned to it. Ask a studio administrator for access.
            </p>
          </div>
        ) : (
          <>
            <header className="mt-5 border-b border-border pb-5">
              <p className="label-eyebrow">{data.project.project_code}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-[clamp(1.6rem,2.6vw,2.2rem)] leading-tight tracking-[-0.01em]">
                  {data.project.title}
                </h1>
                <StatusBadge status={data.project.status} />
              </div>
              <p className="mt-2 text-[12px] text-muted-foreground">
                {data.project.client_name}
                {data.project.organization_name ? ` · ${data.project.organization_name}` : ""}
                {data.project.target_date ? ` · Needed by ${formatDate(data.project.target_date)}` : ""}
              </p>
            </header>

            <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr] lg:items-start">
              <div className="space-y-5">
                <StageSummary counts={data.counts} />

                <section className="border border-border bg-card">
                  <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                    <h2 className="text-[11px] uppercase tracking-[0.18em]">Production items</h2>
                    <span className="text-[11px] tabular-nums text-muted-foreground">{data.items.length}</span>
                  </header>
                  {data.items.length === 0 ? (
                    <p className="px-4 py-4 text-[12px] text-muted-foreground">
                      No items tracked yet. Add the pieces on this order to start counting progress.
                    </p>
                  ) : (
                    <ul>
                      {data.items.map((item) => (
                        <ProductionItemRow
                          key={item.id}
                          item={item}
                          busy={busy}
                          onStageChange={(target, stage) =>
                            run(() => updateProductionItem({ data: { id: target.id, stage } }))
                          }
                          onDelete={(target) => run(() => deleteProductionItem({ data: { id: target.id } }))}
                        />
                      ))}
                    </ul>
                  )}
                  <AddProductionItem
                    busy={busy}
                    onAdd={async (values) => {
                      await run(() => addProductionItem({ data: { project_id: data.project.id, ...values } }));
                      return true;
                    }}
                  />
                </section>
              </div>

              <div className="space-y-5">
                <ProjectArtwork files={data.files} onOpen={openFile} onReview={toggleReview} busyId={busyFile} />
                {data.isAdmin ? (
                  <Assignees
                    assignees={data.assignees}
                    busy={busy}
                    onAssign={async (values) => {
                      await run(() => assignProductionMember({ data: { project_id: data.project.id, ...values } }));
                      return true;
                    }}
                    onRemove={(member) => run(() => unassignProductionMember({ data: { id: member.id } }))}
                  />
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>
    </StudioShell>
  );
}