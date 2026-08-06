import type { CustomerCollectionRow } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import CustomerTrendBadge from "./CustomerTrendBadge";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerCollectionSection({
  rows,
}: {
  rows: CustomerCollectionRow[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerDetail.collections;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <>
      <div className="ax-cust-table-wrap">
        <table className="ax-cust-table">
          <thead>
            <tr>
              <th>{l.collection}</th>
              <th>{l.revenue}</th>
              <th>{l.share}</th>
              <th>{l.trend}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.collection}</td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.revenue, "currency")}
                </td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.sharePercent, "percent")}
                </td>
                <td>
                  <CustomerTrendBadge trend={row.trend} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ax-cust-cards">
        {rows.map((row) => (
          <article key={row.key} className="ax-cust-card-item">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium text-slate-100">{row.collection}</p>
              <CustomerTrendBadge trend={row.trend} />
            </div>
            <p className="mt-1 text-sm text-slate-300 tabular-nums">
              {formatAnalyticsValue(row.revenue, "currency")} ·{" "}
              {formatAnalyticsValue(row.sharePercent, "percent")} {l.share}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
