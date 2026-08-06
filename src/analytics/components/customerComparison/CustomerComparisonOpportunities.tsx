import type { CustomerComparisonOpportunity } from "../../services/customer/customerComparisonTypes";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerComparisonOpportunities({
  rows,
  customerA,
}: {
  rows: CustomerComparisonOpportunity[];
  customerA: string;
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.opportunities;

  if (!rows.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {rows.map((row) => (
        <li key={row.key} className="ax-cust-card-item ax-cmp2-opp">
          <p className="font-medium text-cyan-100">{row.product}</p>
          <p className="mt-1 text-xs text-slate-300">
            {l.alsoBuys}: {row.boughtBy.join(", ")}
          </p>
          <p className="mt-1 text-[10px] text-slate-500">
            {customerA} {l.doesNotBuy}
          </p>
        </li>
      ))}
    </ul>
  );
}
