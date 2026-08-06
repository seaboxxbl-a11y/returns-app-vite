import type { CustomerActivityRow } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerActivitySection({
  rows,
}: {
  rows: CustomerActivityRow[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerDetail.activity;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <div className="ax-cust-timeline">
      {rows.map((row) => (
        <article
          key={`${row.date}-${row.invoice}`}
          className="ax-cust-timeline-item"
        >
          <span className="text-xs text-slate-400 tabular-nums">
            {row.date.slice(0, 10)}
          </span>
          <span className="text-sm font-medium text-slate-100 truncate">
            {row.invoice}
          </span>
          <span className="text-sm tabular-nums text-cyan-200">
            {formatAnalyticsValue(row.revenue, "currency")}
          </span>
          <span className="text-xs tabular-nums text-slate-400">
            {formatAnalyticsValue(row.quantity, "quantity")}
          </span>
        </article>
      ))}
    </div>
  );
}
