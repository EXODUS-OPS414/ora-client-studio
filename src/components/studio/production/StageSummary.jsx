import { PRODUCTION_STAGES } from "@/lib/productionStages";
import { StageTrack } from "@/components/studio/dashboard/StageTrack";

export function StageSummary({ counts }) {
  return (
    <section className="border border-border bg-card">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="text-[11px] uppercase tracking-[0.18em]">Item progress</h2>
        <span className="text-[11px] tabular-nums text-muted-foreground">{counts?.total ?? 0} units</span>
      </header>
      <div className="px-4 py-4">
        <StageTrack counts={counts} showLegend />
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {PRODUCTION_STAGES.map((stage) => (
            <div key={stage.value}>
              <dt className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{stage.short}</dt>
              <dd className="mt-1 font-display text-[24px] leading-none tabular-nums">{counts?.[stage.value] ?? 0}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}