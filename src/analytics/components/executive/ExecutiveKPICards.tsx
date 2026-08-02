/**
 * Executive KPI cards — display query KPIs only (Sprint A6).
 * When comparison is active, shows current + previous on the same card.
 */

import type { AnalyticsKPI } from "../../services/query/queryTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

type Props = {
  kpis: AnalyticsKPI[];
  comparisonLabel?: string | null;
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
  grossRevenue: "Revenue HT",
  creditNotes: "Credit Notes",
  margin: "Margin",
  marginPercent: "Margin %",
  invoices: "Invoices",
  tickets: "Tickets",
  clients: "Active Customers",
  averageTicket: "Average Basket",
  quantity: "Quantity Sold",
};

function formatValue(kpi: AnalyticsKPI, value: number): string {
  if (kpi.format === "percent") return formatAnalyticsValue(value, "percent");
  if (kpi.format === "integer") return formatAnalyticsValue(value, "integer");
  if (kpi.format === "currency") return formatAnalyticsValue(value, "currency");
  if (String(kpi.id) === "quantity") {
    return formatAnalyticsValue(value, "quantity");
  }
  return formatAnalyticsValue(value, "number");
}

export default function ExecutiveKPICards({ kpis, comparisonLabel }: Props) {
  const byId = new Map(kpis.map((k) => [k.id, k]));
  const ordered = ORDER.map((id) => byId.get(id)).filter(
    Boolean
  ) as AnalyticsKPI[];

  return (
    <div className="space-y-2">
      {comparisonLabel && (
        <p className="text-xs text-amber-200/90">
          Comparison: {comparisonLabel} — current vs previous on each card
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {ordered.map((kpi) => {
          const growth = kpi.growthPercent;
          const up = growth != null && growth >= 0;
          const down = growth != null && growth < 0;
          const hasPrev =
            kpi.previousValue != null && Number.isFinite(kpi.previousValue);
          return (
            <article
              key={String(kpi.id)}
              className="ax-exec-card ax-exec-kpi group"
            >
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                {TITLES[String(kpi.id)] || kpi.label}
              </p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-slate-50">
                {formatValue(kpi, kpi.value)}
              </p>
              {hasPrev && (
                <p className="mt-1 text-sm tabular-nums text-slate-400">
                  vs {formatValue(kpi, kpi.previousValue as number)}
                </p>
              )}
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
                  {growth == null
                    ? "—"
                    : `${up ? "▲" : "▼"} ${Math.abs(growth).toFixed(1)}%`}
                </span>
                <Sparkline positive={up || growth == null} />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Decorative sparkline — visual only; values come from KPI cards. */
function Sparkline({ positive }: { positive: boolean }) {
  const color = positive ? "#34d399" : "#fb7185";
  return (
    <svg
      width="56"
      height="20"
      viewBox="0 0 56 20"
      aria-hidden
      className="opacity-70"
    >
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
