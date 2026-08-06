import type { CustomerLostProductRow } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerLostProductsSection({
  rows,
}: {
  rows: CustomerLostProductRow[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerDetail.lostProducts;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <>
      <div className="ax-cust-table-wrap">
        <table className="ax-cust-table">
          <thead>
            <tr>
              <th>{l.product}</th>
              <th>{l.lastPurchase}</th>
              <th>{l.revenueLost}</th>
              <th>{l.qtyPrevious}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="ax-cust-lost-row">
                <td>{row.product}</td>
                <td>{row.lastPurchaseDate?.slice(0, 10) ?? "—"}</td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.revenueLost, "currency")}
                </td>
                <td className="tabular-nums">
                  {formatAnalyticsValue(row.quantityPreviouslyBought, "quantity")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ax-cust-cards">
        {rows.map((row) => (
          <article
            key={row.key}
            className="ax-cust-card-item ax-cust-lost-row"
          >
            <p className="font-medium text-orange-200">{row.product}</p>
            <p className="mt-1 text-xs text-orange-100/80">
              {l.lastPurchase}: {row.lastPurchaseDate?.slice(0, 10) ?? "—"}
            </p>
            <p className="mt-2 text-sm text-slate-200 tabular-nums">
              {formatAnalyticsValue(row.revenueLost, "currency")} ·{" "}
              {formatAnalyticsValue(row.quantityPreviouslyBought, "quantity")}
            </p>
          </article>
        ))}
      </div>
    </>
  );
}
