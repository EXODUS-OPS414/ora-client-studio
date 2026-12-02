export function DashboardKpis({ kpis }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {kpis.map((kpi) => (
        <div key={kpi.label} className="border border-border bg-card p-4">
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">{kpi.label}</p>
          <p className="mt-2 font-display text-[34px] leading-none tabular-nums">{kpi.value}</p>
          {kpi.hint ? <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">{kpi.hint}</p> : null}
        </div>
      ))}
    </div>
  );
}