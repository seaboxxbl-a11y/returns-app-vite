import type {
  CustomerComparisonBundle,
  CustomerComparisonCollectionRow,
} from "../../services/customer/customerComparisonTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerComparisonCollectionTable({
  rows,
  series,
}: {
  rows: CustomerComparisonCollectionRow[];
  series: CustomerComparisonBundle["chartSeries"];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.collections;
  const cols = series.slice(0, 3);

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
              {cols.map((c) => (
                <th key={c.id}>{c.label}</th>
              ))}
              <th>{l.difference}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key}
                className={row.highlight ? "ax-cmp2-highlight" : undefined}
              >
                <td>{row.collection}</td>
                {cols.map((c) => (
                  <td key={c.id} className="tabular-nums text-xs">
                    {formatAnalyticsValue(row.revenues[c.id] ?? 0, "currency")}
                    <span className="block text-slate-500">
                      {formatAnalyticsValue(row.shares[c.id] ?? 0, "percent")}
                    </span>
                  </td>
                ))}
                <td className="tabular-nums font-medium text-amber-200">
                  {formatAnalyticsValue(row.difference, "currency")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ax-cust-cards">
        {rows.slice(0, 10).map((row) => (
          <article key={row.key} className="ax-cust-card-item">
            <p className="font-medium text-slate-100">{row.collection}</p>
            {cols.map((c) => (
              <p key={c.id} className="mt-1 text-xs text-slate-400">
                {c.label}:{" "}
                {formatAnalyticsValue(row.revenues[c.id] ?? 0, "currency")} ·{" "}
                {formatAnalyticsValue(row.shares[c.id] ?? 0, "percent")}
              </p>
            ))}
          </article>
        ))}
      </div>
    </>
  );
}
