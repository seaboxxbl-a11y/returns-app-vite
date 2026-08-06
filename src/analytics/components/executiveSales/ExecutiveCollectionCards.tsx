import type { CollectionPerformanceCard } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

export default function ExecutiveCollectionCards({
  cards,
}: {
  cards: CollectionPerformanceCard[];
}) {
  return (
    <div className="ax-esi-coll-grid">
      {cards.map((card) => (
        <article key={card.id} className="ax-exec-card p-3">
          <p className="text-sm font-semibold text-slate-100">{card.label}</p>
          <div className="mt-2 space-y-1 text-xs text-slate-400">
            <div className="flex justify-between gap-2">
              <span>Revenue</span>
              <strong className="text-slate-200 tabular-nums">
                {formatAnalyticsValue(card.revenue, "currency")}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span>Margin</span>
              <strong className="text-slate-200 tabular-nums">
                {formatAnalyticsValue(card.margin, "currency")}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span>Growth</span>
              <strong
                className={`tabular-nums ${
                  card.tone === "up"
                    ? "text-emerald-300"
                    : card.tone === "down"
                      ? "text-orange-300"
                      : "text-slate-300"
                }`}
              >
                {card.growthPercent == null
                  ? "—"
                  : `${card.growthPercent.toFixed(1)}%`}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span>Share</span>
              <strong className="text-slate-200 tabular-nums">
                {formatAnalyticsValue(card.marketSharePercent, "percent")}
              </strong>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
