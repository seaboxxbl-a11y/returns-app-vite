/**
 * Rule-based trend summary for customer comparison (no AI).
 */

import type { CustomerInsight } from "./customerIntelligenceTypes";
import type {
  CustomerComparisonBehaviour,
  CustomerComparisonCard,
  CustomerComparisonOpportunity,
  CustomerComparisonProductRow,
} from "./customerComparisonTypes";

type Input = {
  cards: CustomerComparisonCard[];
  behaviour: CustomerComparisonBehaviour[];
  products: CustomerComparisonProductRow[];
  opportunities: CustomerComparisonOpportunity[];
  monthlyGrowth: Record<string, number | null>;
};

export function buildComparisonInsights(input: Input): CustomerInsight[] {
  const insights: CustomerInsight[] = [];
  const primary = input.cards.find((c) => c.isPrimary);
  const others = input.cards.filter((c) => !c.isPrimary);
  if (!primary || others.length === 0) {
    return [
      {
        id: "select",
        tone: "neutral",
        message: "Select Customer A and at least one comparison to generate insights.",
      },
    ];
  }

  for (const other of others) {
    const growthA = input.monthlyGrowth[primary.id];
    const growthB = input.monthlyGrowth[other.id];
    if (
      growthA != null &&
      growthB != null &&
      growthA > growthB + 5
    ) {
      insights.push({
        id: `rev-faster-${other.id}`,
        tone: "positive",
        message: `${primary.label} revenue is increasing faster than ${other.label}.`,
      });
    } else if (
      growthA != null &&
      growthB != null &&
      growthB > growthA + 5
    ) {
      insights.push({
        id: `rev-slower-${other.id}`,
        tone: "warning",
        message: `${other.label} revenue is increasing faster than ${primary.label}.`,
      });
    }

    if (other.revenue > primary.revenue * 1.2) {
      insights.push({
        id: `rev-higher-${other.id}`,
        tone: "neutral",
        message: `${other.label} generates ${((other.revenue / Math.max(primary.revenue, 1) - 1) * 100).toFixed(0)}% more revenue than ${primary.label}.`,
      });
    }
  }

  const primaryBehaviour = input.behaviour.find((b) => b.isPrimary);
  for (const b of input.behaviour.filter((x) => !x.isPrimary)) {
    if (
      primaryBehaviour &&
      b.ordersPerMonth < primaryBehaviour.ordersPerMonth * 0.75
    ) {
      insights.push({
        id: `freq-${b.id}`,
        tone: "warning",
        message: `${b.label} is purchasing less frequently than ${primaryBehaviour.label}.`,
      });
    }
    if (
      primaryBehaviour &&
      b.averageBasket > primaryBehaviour.averageBasket * 1.15
    ) {
      insights.push({
        id: `premium-${b.id}`,
        tone: "neutral",
        message: `${b.label} buys more premium products (higher average basket).`,
      });
    }
  }

  const champagneStopped = input.opportunities.find(
    (o) =>
      /champagne/i.test(o.product) &&
      o.boughtBy.length > 0 &&
      !o.customerAHas
  );
  if (champagneStopped) {
    insights.push({
      id: "stopped-champagne",
      tone: "warning",
      message: `${primary.label} does not buy ${champagneStopped.product} while peers do.`,
    });
  }

  const topGap = input.products.find((p) => p.highlight);
  if (topGap && topGap.difference > 0) {
    insights.push({
      id: "product-gap",
      tone: "neutral",
      message: `Largest quantity gap on ${topGap.product} (${topGap.difference.toFixed(0)} units difference).`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "stable",
      tone: "neutral",
      message: "Customers show similar purchasing patterns for the selected filters.",
    });
  }

  return insights.slice(0, 8);
}
