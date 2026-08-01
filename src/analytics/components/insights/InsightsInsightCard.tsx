import type { InsightCard } from "../../models/insights/InsightCard";

type Props = {
  card: InsightCard;
  onClick?: () => void;
};

export default function InsightsInsightCard({ card, onClick }: Props) {
  const toneClass =
    card.tone === "positive"
      ? "is-positive"
      : card.tone === "negative"
        ? "is-negative"
        : "";

  return (
    <button
      type="button"
      className={`ax-ins-card w-full text-left ${toneClass}`}
      onClick={onClick}
    >
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{card.title}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-50">{card.value}</p>
      {card.subtitle ? (
        <p className="mt-1 text-xs text-slate-400">{card.subtitle}</p>
      ) : null}
    </button>
  );
}
