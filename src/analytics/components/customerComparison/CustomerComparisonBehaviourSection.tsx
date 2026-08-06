import type { CustomerComparisonBehaviour } from "../../services/customer/customerComparisonTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerComparisonBehaviourSection({
  rows,
}: {
  rows: CustomerComparisonBehaviour[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.behaviour;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {rows.map((row) => (
        <article
          key={row.id}
          className={`ax-exec-card${row.isPrimary ? " ring-1 ring-cyan-400/30" : ""}`}
        >
          <p className="mb-2 text-sm font-semibold text-slate-100">{row.label}</p>
          <div className="space-y-1 text-xs">
            <div className="ax-cmp2-metric">
              <span>{l.interval}</span>
              <strong>
                {row.averageOrderIntervalDays != null
                  ? `${row.averageOrderIntervalDays} days`
                  : "—"}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.ordersPerMonth}</span>
              <strong>{formatAnalyticsValue(row.ordersPerMonth, "number")}</strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.avgBasket}</span>
              <strong>
                {formatAnalyticsValue(row.averageBasket, "currency")}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.avgMargin}</span>
              <strong>
                {formatAnalyticsValue(row.averageMarginPercent, "percent")}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.largestInvoice}</span>
              <strong>
                {formatAnalyticsValue(row.largestInvoice, "currency")}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.smallestInvoice}</span>
              <strong>
                {formatAnalyticsValue(row.smallestInvoice, "currency")}
              </strong>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
