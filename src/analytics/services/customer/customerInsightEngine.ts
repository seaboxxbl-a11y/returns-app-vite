/**
 * Rule-based sales insights from customer intelligence metrics (no AI).
 */

import type {
  CustomerCollectionRow,
  CustomerInsight,
  CustomerOverview,
  CustomerProductRow,
  CustomerTrendPoint,
  CustomerYearSeries,
  TrendDirection,
} from "./customerIntelligenceTypes";

type InsightInput = {
  overview: CustomerOverview;
  monthlyTrend: CustomerTrendPoint[];
  yearComparison: CustomerYearSeries[];
  topProducts: CustomerProductRow[];
  collections: CustomerCollectionRow[];
  periodRevenue: number;
  previousPeriodRevenue: number;
  periodTickets: number;
  previousPeriodTickets: number;
  periodMarginPercent: number;
  previousPeriodMarginPercent: number;
  lostCollectionNames: string[];
};

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function trendFromChange(change: number | null, threshold = 5): TrendDirection {
  if (change == null || Math.abs(change) < threshold) return "stable";
  return change > 0 ? "up" : "down";
}

export function buildCustomerInsights(input: InsightInput): CustomerInsight[] {
  const insights: CustomerInsight[] = [];
  const revChange = pctChange(
    input.periodRevenue,
    input.previousPeriodRevenue
  );
  const revTrend = trendFromChange(revChange);

  if (revTrend === "up") {
    insights.push({
      id: "revenue-up",
      tone: "positive",
      message: `Revenue is increasing (${revChange != null ? `${revChange.toFixed(1)}%` : "vs prior period"}).`,
    });
  } else if (revTrend === "down") {
    insights.push({
      id: "revenue-down",
      tone: "negative",
      message: `Revenue is decreasing (${revChange != null ? `${Math.abs(revChange).toFixed(1)}%` : "vs prior period"}).`,
    });
  }

  const ticketChange = pctChange(
    input.periodTickets,
    input.previousPeriodTickets
  );
  const freqTrend = trendFromChange(ticketChange, 8);
  if (freqTrend === "down") {
    insights.push({
      id: "frequency-down",
      tone: "warning",
      message: "Buying frequency has reduced compared to the prior period.",
    });
  } else if (freqTrend === "up") {
    insights.push({
      id: "frequency-up",
      tone: "positive",
      message: "Buying frequency is improving vs the prior period.",
    });
  }

  const marginChange = input.periodMarginPercent - input.previousPeriodMarginPercent;
  if (marginChange > 1) {
    insights.push({
      id: "margin-up",
      tone: "positive",
      message: `Margin is improving (+${marginChange.toFixed(1)} pts vs prior period).`,
    });
  } else if (marginChange < -1) {
    insights.push({
      id: "margin-down",
      tone: "warning",
      message: `Margin has declined (${marginChange.toFixed(1)} pts vs prior period).`,
    });
  }

  const topCollection = input.collections[0];
  const secondCollection = input.collections[1];
  if (topCollection && secondCollection) {
    if (topCollection.sharePercent >= 45) {
      insights.push({
        id: "collection-dominant",
        tone: "neutral",
        message: `${topCollection.collection} dominates purchases (${topCollection.sharePercent.toFixed(0)}% of revenue).`,
      });
    }
    if (
      topCollection.trend === "up" &&
      secondCollection.trend === "down"
    ) {
      insights.push({
        id: "top-collection-changed",
        tone: "neutral",
        message: `Top collection momentum shifted toward ${topCollection.collection}.`,
      });
    }
  }

  for (const name of input.lostCollectionNames.slice(0, 2)) {
    insights.push({
      id: `stopped-${name}`,
      tone: "warning",
      message: `Stopped purchasing ${name} during the selected period.`,
    });
  }

  const declining = input.topProducts.filter((p) => p.trend === "down").slice(0, 2);
  for (const p of declining) {
    insights.push({
      id: `product-declining-${p.key}`,
      tone: "warning",
      message: `${p.product} sales are declining vs the prior period.`,
    });
  }

  if (input.monthlyTrend.length >= 3) {
    const recent = input.monthlyTrend.slice(-3);
    const avg =
      recent.reduce((s, p) => s + p.revenue, 0) / recent.length;
    const prior = input.monthlyTrend.slice(-6, -3);
    if (prior.length) {
      const priorAvg =
        prior.reduce((s, p) => s + p.revenue, 0) / prior.length;
      if (priorAvg > 0 && avg > priorAvg * 1.12) {
        insights.push({
          id: "recent-momentum",
          tone: "positive",
          message: "Recent monthly spend shows upward momentum.",
        });
      }
    }
  }

  const currentYear = input.yearComparison.find(
    (y) => y.year === new Date().getFullYear()
  );
  const prevYear = input.yearComparison.find(
    (y) => y.year === new Date().getFullYear() - 1
  );
  if (currentYear && prevYear) {
    const curTotal = currentYear.points.reduce((s, p) => s + p.revenue, 0);
    const prevTotal = prevYear.points.reduce((s, p) => s + p.revenue, 0);
    const yoy = pctChange(curTotal, prevTotal);
    if (yoy != null && yoy > 10) {
      insights.push({
        id: "yoy-growth",
        tone: "positive",
        message: `Year-to-date revenue is ${yoy.toFixed(0)}% ahead of the same calendar period last year.`,
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      id: "stable",
      tone: "neutral",
      message: "Customer activity is stable for the selected filters.",
    });
  }

  return insights.slice(0, 8);
}

export { trendFromChange, pctChange };
