import type {
  CustomerComparisonBundle,
  CustomerComparisonProductRow,
} from "../../services/customer/customerComparisonTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerComparisonProductTable({
  rows,
  series,
}: {
  rows: CustomerComparisonProductRow[];
  series: CustomerComparisonBundle["chartSeries"];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.products;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  const cols = series.slice(0, 4);

  return (
    <>
      <div className="ax-cust-table-wrap">
        <table className="ax-cust-table">
          <thead>
            <tr>
              <th>{l.product}</th>
              {cols.map((c) => (
                <th key={c.id}>{c.label} {l.qty}</th>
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
                <td>{row.product}</td>
                {cols.map((c) => (
                  <td key={c.id} className="tabular-nums">
                    {formatAnalyticsValue(row.quantities[c.id] ?? 0, "quantity")}
                  </td>
                ))}
                <td className="tabular-nums font-medium text-amber-200">
                  {formatAnalyticsValue(row.difference, "quantity")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ax-cust-cards">
        {rows.slice(0, 12).map((row) => (
          <article
            key={row.key}
            className={`ax-cust-card-item${row.highlight ? " ax-cmp2-highlight" : ""}`}
          >
            <p className="font-medium text-slate-100">{row.product}</p>
            <div className="mt-2 space-y-1 text-xs text-slate-400">
              {cols.map((c) => (
                <p key={c.id}>
                  {c.label}:{" "}
                  <strong className="text-slate-200">
                    {formatAnalyticsValue(row.quantities[c.id] ?? 0, "quantity")}
                  </strong>
                </p>
              ))}
              <p className="text-amber-200">
                {l.difference}: {formatAnalyticsValue(row.difference, "quantity")}
              </p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
