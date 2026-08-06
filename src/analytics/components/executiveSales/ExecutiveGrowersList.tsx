import type { CustomerGrowthRow } from "../../services/executive/executiveSalesIntelligenceTypes";
import type { ExecutiveDashboardFilters } from "../../services/executiveDashboardService";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsDrilldownOptional } from "../../context/AnalyticsDrilldownContext";

export default function ExecutiveGrowersList({
  rows,
  filters,
}: {
  rows: CustomerGrowthRow[];
  filters?: ExecutiveDashboardFilters;
}) {
  const drilldown = useAnalyticsDrilldownOptional();

  if (!rows.length) {
    return <p className="text-sm text-slate-400">No growth leaders this month.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <button
          key={row.key}
          type="button"
          className="ax-esi-list-row-btn"
          aria-label={`View ${row.customer} details`}
          onClick={() =>
            drilldown?.openDrilldown({
              kind: "customer",
              title: row.customer,
              key: row.key,
              label: row.customer,
              filters,
              summaryLines: [
                { label: "Growth", value: `▲ ${row.growthPercent.toFixed(1)}%` },
                {
                  label: "Revenue gained",
                  value: formatAnalyticsValue(row.revenueGained, "currency"),
                },
                {
                  label: "Current revenue",
                  value: formatAnalyticsValue(row.currentRevenue, "currency"),
                },
              ],
            })
          }
        >
          <span className="min-w-0 truncate text-sm font-medium text-slate-100">
            {row.customer}
          </span>
          <span className="shrink-0 text-right text-xs">
            <span className="block font-semibold text-emerald-300 tabular-nums">
              ▲ {row.growthPercent.toFixed(1)}%
            </span>
            <span className="text-slate-400 tabular-nums">
              +{formatAnalyticsValue(row.revenueGained, "currency")}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
