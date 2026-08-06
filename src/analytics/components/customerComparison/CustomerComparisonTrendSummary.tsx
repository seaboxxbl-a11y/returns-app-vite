import CustomerInsightsSection from "../customer/CustomerInsightsSection";
import type { CustomerInsight } from "../../services/customer/customerIntelligenceTypes";

export default function CustomerComparisonTrendSummary({
  insights,
}: {
  insights: CustomerInsight[];
}) {
  return <CustomerInsightsSection insights={insights} />;
}
