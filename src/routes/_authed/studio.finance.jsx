import { Link, createFileRoute, useRouterState } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { getFinanceReport } from "@/lib/workflow-fns";
import { PAYMENT_TERMS, formatMoney } from "@/lib/finance-model";
import { downloadCsv, formatDate, toCsv } from "@/lib/format";
import { StudioShell } from "@/components/studio/StudioShell";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Breadcrumbs, Empty, Panel } from "@/components/workflow/ui";

const day = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const VIEWS = ["all", "outstanding", "below_target", "missing_costs"];

// Money across projects, from the same ledger and rules as each project's Payments tab. Studio only:
// costs and margins never leave the studio.
export const Route = createFileRoute("/_authed/studio/finance")({
  validateSearch: (search) => ({ from: day(search.from), to: day(search.to), view: VIEWS.includes(search.view) ? search.view : undefined }),
  loaderDeps: ({ search }) => ({ from: search.from, to: search.to }),
  loader: ({ deps }) => getFinanceReport({ data: { from: deps.from || "", to: deps.to || "" } }),
  staleTime: 15_000,
  head: () => ({ meta: [{ title: "Finance — ORA command centre" }] }),
  component: FinancePage,
});

function FinancePage() {
  const { user } = Route.useRouteContext();
  const report = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const here = useRouterState({ select: (s) => s.location.href });
  const view = search.view ?? "all";
  const rows = report.rows.filter((r) =>
    view === "outstanding" ? r.balance_due > 0 && r.status !== "cancelled" : view === "below_target" ? r.below_target : view === "missing_costs" ? !r.costs_recorded && ["production", "quality_inspection", "delivery", "completed"].includes(r.status) : true,
  );
  const t = report.totals;
  const tile = (label, value, key) => (
    <button
      type="button"
      onClick={() => navigate({ search: (prev) => ({ ...prev, view: key === "all" ? undefined : key }), replace: true })}
      aria-pressed={view === key}
      className={`min-h-[88px] border p-4 text-left ${view === key ? "border-foreground" : "border-border"} bg-card hover:border-foreground`}
    >
      <span className="block text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
      <span className="mt-2 block font-display text-[1.6rem] leading-none">{value}</span>
    </button>
  );
  const exportCsv = () =>
    downloadCsv(
      `ora-finance-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(rows, [
        { label: "Project", value: (r) => r.project_code },
        { label: "Client", value: (r) => r.client_name },
        { label: "Organization", value: (r) => r.organization_name },
        { label: "Status", value: (r) => r.status },
        { label: "Accepted", value: (r) => r.accepted_on },
        { label: "Terms", value: (r) => r.terms },
        { label: "Approved total", value: (r) => r.approved_total },
        { label: "Collected (net)", value: (r) => r.paid },
        { label: "Refunded", value: (r) => r.refunded },
        { label: "Credited", value: (r) => r.credited },
        { label: "Balance due", value: (r) => r.balance_due },
        { label: "Revenue", value: (r) => r.revenue },
        { label: "Costs", value: (r) => r.total_cost },
        { label: "Gross profit", value: (r) => r.gross_profit },
        { label: "Margin %", value: (r) => (r.gross_margin ?? "") },
        { label: "Margin note", value: (r) => r.exception_reason },
      ]),
    );
  return (
    <StudioShell user={user}>
      <div className="mx-auto max-w-[1180px] px-5 py-8 lg:px-8">
        <Breadcrumbs items={[{ label: "Command centre", to: "/studio" }, { label: "Finance" }]} />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <p className="label-eyebrow">Finance</p>
            <h1 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-tight">Money in, money owed, margin.</h1>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Standard {report.policy.default_deposit_percent}% deposit · margin target {report.policy.target_gross_margin}% · internal only
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {["from", "to"].map((key) => (
              <label key={key} className="text-[11px] text-muted-foreground">
                {key === "from" ? "Accepted from" : "to"}
                <input
                  type="date"
                  value={search[key] ?? ""}
                  onChange={(e) => navigate({ search: (prev) => ({ ...prev, [key]: e.target.value || undefined }), replace: true })}
                  className="mt-1 block min-h-[44px] border border-border bg-card px-2 text-[13px] text-foreground"
                />
              </label>
            ))}
            <button type="button" onClick={exportCsv} className="inline-flex min-h-[44px] items-center gap-2 border border-border px-3 text-[12px] hover:border-foreground">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tile("Approved", formatMoney(t.approved_total), "all")}
          {tile("Outstanding", formatMoney(t.outstanding), "outstanding")}
          {tile(`Below ${report.policy.target_gross_margin}% margin`, t.below_target, "below_target")}
          {tile("In production without costs", t.missing_costs, "missing_costs")}
        </div>
        <p className="mt-3 text-[12px] text-muted-foreground">
          Collected {formatMoney(t.collected)} net of {formatMoney(t.refunded)} refunds · gross profit {formatMoney(t.gross_profit)} on {formatMoney(t.revenue_with_costs)} costed revenue
          {t.gross_margin === null ? "" : ` (${t.gross_margin}%)`}.
        </p>

        <Panel title={`Projects (${rows.length})`} className="mt-5">
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-[12.5px]">
                <thead>
                  <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                    <th className="px-4 py-2 font-normal">Project</th>
                    <th className="px-4 py-2 font-normal">Status</th>
                    <th className="px-4 py-2 font-normal">Terms</th>
                    <th className="px-4 py-2 text-right font-normal">Approved</th>
                    <th className="px-4 py-2 text-right font-normal">Collected</th>
                    <th className="px-4 py-2 text-right font-normal">Balance</th>
                    <th className="px-4 py-2 text-right font-normal">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.project_code} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-2">
                        <Link to="/studio/projects/$code" params={{ code: r.project_code }} search={{ tab: "payments", from: here }} className="underline-offset-4 hover:underline">
                          {r.project_code}
                        </Link>
                        <span className="block text-[11px] text-muted-foreground">
                          {r.client_name}
                          {r.organization_name ? ` · ${r.organization_name}` : ""} · {r.accepted_on ? formatDate(r.accepted_on) : ""}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-2 text-[11.5px]">{PAYMENT_TERMS[r.terms]?.short ?? r.terms}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatMoney(r.approved_total)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatMoney(r.paid)}</td>
                      <td className={`px-4 py-2 text-right tabular-nums ${r.overdue ? "text-destructive" : ""}`}>
                        <Link to="/studio/projects/$code" params={{ code: r.project_code }} search={{ tab: "payments", from: here }} hash="balance" className="underline-offset-4 hover:underline">
                          {formatMoney(r.balance_due)}
                        </Link>
                        {r.overdue ? <span className="block text-[10.5px]">overdue</span> : null}
                      </td>
                      <td className={`px-4 py-2 text-right tabular-nums ${r.below_target ? "text-destructive" : ""}`}>
                        <Link to="/studio/projects/$code" params={{ code: r.project_code }} search={{ tab: "payments", from: here }} hash="profit" className="underline-offset-4 hover:underline">
                          {r.gross_margin === null ? "no costs" : `${r.gross_margin}%`}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No projects match.</Empty>
          )}
        </Panel>
      </div>
    </StudioShell>
  );
}
