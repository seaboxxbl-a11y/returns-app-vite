import type { CustomerInsight } from "../../services/customer/customerIntelligenceTypes";

export default function CustomerInsightsSection({
  insights,
}: {
  insights: CustomerInsight[];
}) {
  return (
    <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
      {insights.map((insight) => (
        <li
          key={insight.id}
          className={`ax-cust-insight ax-cust-insight--${insight.tone}`}
        >
          {insight.message}
        </li>
      ))}
    </ul>
  );
}
