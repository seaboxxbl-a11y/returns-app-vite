/**
 * Customer Intelligence — typed view models (Phase 2).
 * Derived from existing Analytics facts; no Firestore changes.
 */

import type { ExecutiveFilterOptions } from "../executiveDashboardService";

export type TrendDirection = "up" | "stable" | "down";

export type CustomerOverview = {
  customerName: string;
  customerCode: string | null;
  customerType: string | null;
  salesRepresentative: string | null;
  firstPurchase: string | null;
  lastPurchase: string | null;
  totalPurchases: number;
  totalRevenue: number;
  totalMargin: number;
  averageMarginPercent: number;
  averageOrderValue: number;
  averageMonthlySpend: number;
};

export type CustomerTrendPoint = {
  key: string;
  label: string;
  revenue: number;
  margin: number;
  quantity: number;
};

export type CustomerYearSeries = {
  year: number;
  label: string;
  points: { month: number; monthLabel: string; revenue: number }[];
};

export type CustomerProductRow = {
  key: string;
  product: string;
  revenue: number;
  quantity: number;
  marginPercent: number;
  trend: TrendDirection;
};

export type CustomerCollectionRow = {
  key: string;
  collection: string;
  revenue: number;
  sharePercent: number;
  trend: TrendDirection;
};

export type CustomerLostProductRow = {
  key: string;
  product: string;
  lastPurchaseDate: string | null;
  revenueLost: number;
  quantityPreviouslyBought: number;
};

export type CustomerActivityRow = {
  date: string;
  invoice: string;
  revenue: number;
  quantity: number;
};

export type CustomerInsight = {
  id: string;
  tone: "positive" | "negative" | "neutral" | "warning";
  message: string;
};

export type CustomerIntelligenceBundle = {
  overview: CustomerOverview;
  purchaseTrend: {
    monthly: CustomerTrendPoint[];
    weekly: CustomerTrendPoint[];
    yearly: CustomerTrendPoint[];
  };
  yearComparison: CustomerYearSeries[];
  topProducts: CustomerProductRow[];
  collections: CustomerCollectionRow[];
  lostProducts: CustomerLostProductRow[];
  activity: CustomerActivityRow[];
  insights: CustomerInsight[];
  usingDemoData: boolean;
  comparisonLabel: string | null;
  filterOptions: ExecutiveFilterOptions;
};
