export function DashboardKpis({ kpis }) {
  return (
    <ul className="grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
      {kpis.map((kpi) => (
        <li key={kpi.label}>
          <p className="font-marker text-[16px] uppercase leading-none tracking-[0.14em] text-muted-foreground">{kpi.label}</p>
          <p className="font-marker mt-1 text-[42px] leading-none tabular-nums text-foreground">{kpi.value}</p>
          {kpi.hint ? <p className="font-marker mt-1 text-[16px] leading-[1.2] text-muted-foreground">{kpi.hint}</p> : null}
        </li>
      ))}
    </ul>
  );
}