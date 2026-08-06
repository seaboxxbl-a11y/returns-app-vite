import { Link } from "react-router-dom";
import type { CustomerDeclineRow } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

export default function ExecutiveDeclinesList({
  rows,
}: {
  rows: CustomerDeclineRow[];
}) {
  if (!rows.length) {
    return <p className="text-sm text-slate-400">No significant declines.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <Link
          key={row.key}
          to={`/analytics/customers/${encodeURIComponent(row.key)}?name=${encodeURIComponent(row.customer)}`}
          className="ax-esi-list-row ax-esi-decline"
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
        </Link>
      ))}
    </div>
  );
}
