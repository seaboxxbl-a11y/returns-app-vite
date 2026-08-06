import type { CustomerOverview } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

function formatDate(value: string | null): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

type Item = { label: string; value: string; hero?: boolean };

export default function CustomerOverviewSection({
  overview,
}: {
  overview: CustomerOverview;
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerDetail.overview;

  const items: Item[] = [
    { label: l.customerName, value: overview.customerName, hero: true },
    { label: l.customerCode, value: overview.customerCode ?? "—" },
    { label: l.customerType, value: overview.customerType ?? "—" },
    { label: l.salesRep, value: overview.salesRepresentative ?? "—" },
    { label: l.firstPurchase, value: formatDate(overview.firstPurchase) },
    { label: l.lastPurchase, value: formatDate(overview.lastPurchase) },
    {
      label: l.totalPurchases,
      value: formatAnalyticsValue(overview.totalPurchases, "integer"),
    },
    {
      label: l.totalRevenue,
      value: formatAnalyticsValue(overview.totalRevenue, "currency"),
      hero: true,
    },
    {
      label: l.totalMargin,
      value: formatAnalyticsValue(overview.totalMargin, "currency"),
    },
    {
      label: l.avgMargin,
      value: formatAnalyticsValue(overview.averageMarginPercent, "percent"),
    },
    {
      label: l.avgOrder,
      value: formatAnalyticsValue(overview.averageOrderValue, "currency"),
    },
    {
      label: l.avgMonthly,
      value: formatAnalyticsValue(overview.averageMonthlySpend, "currency"),
    },
  ];

  return (
    <div className="ax-cust-grid">
      {items.map((item) => (
        <article
          key={item.label}
          className={`ax-exec-card ax-cust-kpi${item.hero ? " ax-cust-kpi--hero" : ""}`}
        >
          <p className="ax-cust-kpi-label">{item.label}</p>
          <p className="ax-cust-kpi-value">{item.value}</p>
        </article>
      ))}
    </div>
  );
}
