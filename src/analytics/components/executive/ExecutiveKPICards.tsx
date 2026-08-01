/**
 * Executive KPI cards — display query KPIs only (Sprint A6).
 */

import type { AnalyticsKPI } from "../../services/query/queryTypes";

type Props = {
  kpis: AnalyticsKPI[];
};

const ORDER = [
  "netRevenue",
  "grossRevenue",
  "creditNotes",
  "margin",
  "marginPercent",
  "invoices",
  "tickets",
  "clients",
  "averageTicket",
  "quantity",
];

const TITLES: Record<string, string> = {
  netRevenue: "Net Revenue",
  grossRevenue: "Gross Revenue",
  creditNotes: "Credit Notes",
  margin: "Margin",
  marginPercent: "Margin %",
  invoices: "Invoices",
  tickets: "Tickets",
  clients: "Active Customers",
  averageTicket: "Average Basket",
  quantity: "Quantity Sold",
};

function formatValue(kpi: AnalyticsKPI): string {
  const v = kpi.value;
  if (kpi.format === "percent") return `${v.toFixed(1)}%`;
  if (kpi.format === "integer") return Math.round(v).toLocaleString();
  if (kpi.format === "currency") {
    return v.toLocaleString(undefined, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  }
  return v.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export default function ExecutiveKPICards({ kpis }: Props) {
  const byId = new Map(kpis.map((k) => [k.id, k]));
  const ordered = ORDER.map((id) => byId.get(id)).filter(Boolean) as AnalyticsKPI[];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {ordered.map((kpi) => {
        const growth = kpi.growthPercent;
        const up = growth != null && growth >= 0;
        const down = growth != null && growth < 0;
        return (
          <article key={String(kpi.id)} className="ax-exec-card ax-exec-kpi group">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
              {TITLES[String(kpi.id)] || kpi.label}
            </p>
            <p className="mt-2 text-xl font-semibold tabular-nums text-slate-50">
              {formatValue(kpi)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
                  up
                    ? "text-emerald-400"
                    : down
                      ? "text-rose-400"
                      : "text-slate-500"
                }`}
              >
                {growth == null ? "—" : `${up ? "▲" : "▼"} ${Math.abs(growth).toFixed(1)}%`}
              </span>
              <Sparkline positive={up || growth == null} />
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** Decorative sparkline placeholder — no business values. */
function Sparkline({ positive }: { positive: boolean }) {
  const color = positive ? "#34d399" : "#fb7185";
  return (
    <svg width="56" height="20" viewBox="0 0 56 20" aria-hidden className="opacity-70">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        points={
          positive
            ? "0,14 8,12 16,13 24,9 32,10 40,6 48,7 56,3"
            : "0,4 8,6 16,5 24,9 32,8 40,12 48,11 56,15"
        }
      />
    </svg>
  );
}
