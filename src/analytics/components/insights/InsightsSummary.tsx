import type { InsightsResponse } from "../../models/insights/InsightsResponse";
import InsightsInsightCard from "./InsightsInsightCard";

type Props = {
  response: InsightsResponse;
  onCardClick?: (question: string) => void;
};

export default function InsightsSummary({ response, onCardClick }: Props) {
  return (
    <div className="space-y-3">
      <div className="ax-exec-card">
        <p className="text-sm text-slate-300">{response.summaryText}</p>
        <p className="mt-2 text-[11px] text-slate-500">
          Intent: {response.intent.kind} · confidence{" "}
          {(response.intent.confidence * 100).toFixed(0)}% · Query Engine{" "}
          {response.engineResult.meta.durationMs}ms
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {response.cards.map((card) => (
          <InsightsInsightCard
            key={card.id}
            card={card}
            onClick={
              onCardClick
                ? () => onCardClick(`Show more about ${card.title}`)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}
