import type { CustomerComparisonCard } from "../../services/customer/customerComparisonTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

function fmtDate(v: string | null): string {
  return v ? v.slice(0, 10) : "—";
}

export default function CustomerComparisonCards({
  cards,
}: {
  cards: CustomerComparisonCard[];
}) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.cards;

  if (!cards.length) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <div className="ax-cmp2-cards">
      {cards.map((card) => (
        <article
          key={card.id}
          className={`ax-cmp2-card${card.isPrimary ? " ax-cmp2-card--primary" : ""}`}
        >
          <p className="ax-cmp2-card-title">
            {card.label}
            {card.isSegment ? (
              <span className="ml-1 text-[10px] font-normal text-slate-400">
                ({l.segment})
              </span>
            ) : null}
          </p>
          <div className="space-y-0.5">
            <div className="ax-cmp2-metric">
              <span>{l.revenue}</span>
              <strong>{formatAnalyticsValue(card.revenue, "currency")}</strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.margin}</span>
              <strong>{formatAnalyticsValue(card.margin, "currency")}</strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.marginPct}</span>
              <strong>
                {formatAnalyticsValue(card.marginPercent, "percent")}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.orders}</span>
              <strong>{formatAnalyticsValue(card.orders, "integer")}</strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.avgOrder}</span>
              <strong>
                {formatAnalyticsValue(card.averageOrder, "currency")}
              </strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.firstPurchase}</span>
              <strong>{fmtDate(card.firstPurchase)}</strong>
            </div>
            <div className="ax-cmp2-metric">
              <span>{l.lastPurchase}</span>
              <strong>{fmtDate(card.lastPurchase)}</strong>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
