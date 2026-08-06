import type { CustomerDeclineRow } from "../../services/executive/executiveSalesIntelligenceTypes";
import type { ExecutiveDashboardFilters } from "../../services/executiveDashboardService";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsDrilldownOptional } from "../../context/AnalyticsDrilldownContext";

export default function ExecutiveDeclinesList({
  rows,
  filters,
}: {
  rows: CustomerDeclineRow[];
  filters?: ExecutiveDashboardFilters;
}) {
  const drilldown = useAnalyticsDrilldownOptional();

  if (!rows.length) {
    return <p className="text-sm text-slate-400">No significant declines.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <button
          key={row.key}
          type="button"
          className="ax-esi-list-row-btn ax-esi-decline"
          aria-label={`View ${row.customer} details`}
          onClick={() =>
            drilldown?.openDrilldown({
              kind: "customer",
              title: row.customer,
              key: row.key,
              label: row.customer,
              filters,
              summaryLines: [
                { label: "Decline", value: `▼ ${row.lostPercent.toFixed(1)}%` },
                {
                  label: "Revenue lost",
                  value: formatAnalyticsValue(row.revenueDecrease, "currency"),
                },
                {
                  label: "Last purchase",
                  value: row.lastPurchase?.slice(0, 10) ?? "—",
                },
              ],
            })
          }
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-orange-100">
              {row.customer}
            </p>
            <p className="text-[10px] text-orange-200/70">
              Last: {row.lastPurchase?.slice(0, 10) ?? "—"}
            </p>
          </div>
          <span className="shrink-0 text-right text-xs">
            <span className="block font-semibold text-orange-300 tabular-nums">
              ▼ {row.lostPercent.toFixed(1)}%
            </span>
            <span className="text-orange-200/80 tabular-nums">
              −{formatAnalyticsValue(row.revenueDecrease, "currency")}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
