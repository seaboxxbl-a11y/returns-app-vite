import { useNavigate } from "react-router-dom";
import type { ProductMovementCard } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

const KIND_LABEL: Record<ProductMovementCard["kind"], string> = {
  growing: "Growing",
  declining: "Declining",
  new: "New",
  disappearing: "Disappearing",
};

export default function ExecutiveProductMovement({
  cards,
}: {
  cards: ProductMovementCard[];
}) {
  const nav = useNavigate();

  if (!cards.length) {
    return <p className="text-sm text-slate-400">No product movement detected.</p>;
  }

  return (
    <div className="ax-esi-product-grid">
      {cards.map((card) => (
        <button
          key={card.id}
          type="button"
          className="ax-esi-product-card"
          onClick={() =>
            nav(`/analytics/products?highlight=${encodeURIComponent(card.product)}`)
          }
        >
          <p className="text-[10px] font-semibold uppercase text-cyan-300/80">
            {KIND_LABEL[card.kind]}
          </p>
          <p className="mt-1 truncate text-sm font-medium text-slate-100">
            {card.product}
          </p>
          <p className="mt-1 text-xs text-slate-400">{card.detail}</p>
          <p className="mt-1 text-xs tabular-nums text-slate-300">
            {formatAnalyticsValue(Math.abs(card.value), "currency")}
          </p>
        </button>
      ))}
    </div>
  );
}
