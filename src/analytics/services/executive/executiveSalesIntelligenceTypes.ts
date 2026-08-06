/**
 * Executive Sales Intelligence — view models (Phase 4).
 */

import type { ExecutiveFilterOptions } from "../executiveDashboardService";

export type TrendTone = "up" | "down" | "flat";

export type ExecutiveScoreboardKpi = {
  id: string;
  label: string;
  value: number;
  previousValue: number;
  growthPercent: number | null;
  tone: TrendTone;
  format: "currency" | "percent" | "integer" | "number";
  sparkline: number[];
};

export type CustomerGrowthRow = {
  key: string;
  customer: string;
  growthPercent: number;
  revenueGained: number;
  currentRevenue: number;
  trend: TrendTone;
};

export type CustomerDeclineRow = {
  key: string;
  customer: string;
  lostPercent: number;
  revenueDecrease: number;
  lastPurchase: string | null;
};

export type ProductMovementCard = {
  id: string;
  kind: "growing" | "declining" | "new" | "disappearing";
  product: string;
  key: string;
  detail: string;
  value: number;
};

export type CollectionPerformanceCard = {
  id: string;
  label: string;
  revenue: number;
  margin: number;
  growthPercent: number | null;
  marketSharePercent: number;
  tone: TrendTone;
};

export type VisitPriority = "high" | "medium" | "low";

export type CustomerVisitRow = {
  key: string;
  customer: string;
  reason: string;
  priority: VisitPriority;
  lastPurchase: string | null;
  revenueChangePercent: number | null;
};

export type ExecutiveOpportunity = {
  id: string;
  kind: string;
  title: string;
  detail: string;
};

export type TimelineEventKind =
  | "large_customer"
  | "revenue_increase"
  | "revenue_drop"
  | "first_purchase"
  | "last_purchase"
  | "lost_customer"
  | "recovered_customer";

export type ExecutiveTimelineEvent = {
  id: string;
  kind: TimelineEventKind;
  date: string;
  title: string;
  detail: string;
  amount?: number;
};

export type HeatmapCell = {
  customer: string;
  key: string;
  month: string;
  monthLabel: string;
  revenue: number;
  tone: TrendTone;
};

export type ExecutiveSalesIntelligenceBundle = {
  scoreboard: ExecutiveScoreboardKpi[];
  growers: CustomerGrowthRow[];
  declines: CustomerDeclineRow[];
  productMovement: ProductMovementCard[];
  collections: CollectionPerformanceCard[];
  visits: CustomerVisitRow[];
  opportunities: ExecutiveOpportunity[];
  timeline: ExecutiveTimelineEvent[];
  heatmap: {
    customers: string[];
    months: string[];
    monthLabels: string[];
    cells: HeatmapCell[];
  };
  filterOptions: ExecutiveFilterOptions;
  usingDemoData: boolean;
};
