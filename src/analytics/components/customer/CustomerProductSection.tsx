import { useMemo, useState } from "react";
import type { CustomerProductRow } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import CustomerTrendBadge from "./CustomerTrendBadge";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

type SortKey = "product" | "revenue" | "quantity" | "marginPercent" | "trend";

export default function CustomerProductSection({
  rows,
}: {
  rows: CustomerProductRow[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerDetail.products;
  const [sortKey, setSortKey] = useState<SortKey>("revenue");
  const [sortAsc, setSortAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "product") {
        cmp = a.product.localeCompare(b.product);
      } else if (sortKey === "trend") {
        const order = { up: 2, stable: 1, down: 0 };
        cmp = order[a.trend] - order[b.trend];
      } else {
        cmp = (a[sortKey] as number) - (b[sortKey] as number);
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === "product");
    }
  };

  const sortIndicator = (key: SortKey) =>
    sortKey === key ? (sortAsc ? " ↑" : " ↓") : "";

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <>
      <div className="ax-cust-table-wrap">
        <table className="ax-cust-table">
          <thead>
            <tr>
              <th
                className="ax-cust-sortable"
                onClick={() => toggleSort("product")}
              >
                {l.product}
                {sortIndicator("product")}
              </th>
              <th
                className="ax-cust-sortable"
                onClick={() => toggleSort("revenue")}
              >
                {l.revenue}
                {sortIndicator("revenue")}
              </th>
              <th
                className="ax-cust-sortable"
                onClick={() => toggleSort("quantity")}
              >
                {l.quantity}
                {sortIndicator("quantity")}
              </th>
              <th
                className="ax-cust-sortable"
                onClick={() => toggleSort("marginPercent")}
              >
                {l.margin}
                {sortIndicator("marginPercent")}
              </th>
              <th
                className="ax-cust-sortable"
                onClick={() => toggleSort("trend")}
              >
                {l.trend}
                {sortIndicator("trend")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr key={row.key}>
                <td>{row.product}</td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.revenue, "currency")}
                </td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.quantity, "quantity")}
                </td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.marginPercent, "percent")}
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
        {sorted.map((row) => (
          <article key={row.key} className="ax-cust-card-item">
            <p className="font-medium text-slate-100">{row.product}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-400">
              <span>
                {l.revenue}:{" "}
                <strong className="text-slate-200">
                  {formatAnalyticsValue(row.revenue, "currency")}
                </strong>
              </span>
              <span>
                {l.quantity}:{" "}
                <strong className="text-slate-200">
                  {formatAnalyticsValue(row.quantity, "quantity")}
                </strong>
              </span>
              <span>
                {l.margin}:{" "}
                <strong className="text-slate-200">
                  {formatAnalyticsValue(row.marginPercent, "percent")}
                </strong>
              </span>
              <span>
                <CustomerTrendBadge trend={row.trend} />
              </span>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
