import { Link } from "react-router-dom";
import type { CustomerGrowthRow } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

export default function ExecutiveGrowersList({
  rows,
}: {
  rows: CustomerGrowthRow[];
}) {
  if (!rows.length) {
    return <p className="text-sm text-slate-400">No growth leaders this month.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <Link
          key={row.key}
          to={`/analytics/customers/${encodeURIComponent(row.key)}?name=${encodeURIComponent(row.customer)}`}
          className="ax-esi-list-row"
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
        </Link>
      ))}
    </div>
  );
}
