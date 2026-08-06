/**
 * Customer Comparison — view models (Phase 3).
 */

import type { ExecutiveFilterOptions } from "../executiveDashboardService";
import type { CustomerInsight } from "./customerIntelligenceTypes";

export type CustomerComparisonMode = "customers" | "segment";

export type CustomerComparisonSelection = {
  customerA: string;
  mode: CustomerComparisonMode;
  /** Individual comparison customers (when mode === customers). */
  compareCustomers: string[];
  /** Customer type segment e.g. Hotel (when mode === segment). */
  segmentType: string | null;
};

export type CustomerComparisonCard = {
  id: string;
  label: string;
  isPrimary: boolean;
  isSegment: boolean;
  revenue: number;
  margin: number;
  marginPercent: number;
  orders: number;
  averageOrder: number;
  firstPurchase: string | null;
  lastPurchase: string | null;
};

export type CustomerComparisonProductRow = {
  product: string;
  key: string;
  quantities: Record<string, number>;
  maxQty: number;
  minQty: number;
  difference: number;
  highlight: boolean;
};

export type CustomerComparisonCollectionRow = {
  collection: string;
  key: string;
  revenues: Record<string, number>;
  shares: Record<string, number>;
  difference: number;
  highlight: boolean;
};

export type CustomerComparisonBehaviour = {
  id: string;
  label: string;
  isPrimary: boolean;
  isSegment: boolean;
  averageOrderIntervalDays: number | null;
  ordersPerMonth: number;
  averageBasket: number;
  averageMarginPercent: number;
  largestInvoice: number;
  smallestInvoice: number;
};

export type CustomerComparisonOpportunity = {
  product: string;
  key: string;
  boughtBy: string[];
  customerAHas: boolean;
};

export type CustomerComparisonBundle = {
  cards: CustomerComparisonCard[];
  revenueChart: Record<string, string | number>[];
  chartSeries: { id: string; label: string; color: string }[];
  products: CustomerComparisonProductRow[];
  collections: CustomerComparisonCollectionRow[];
  behaviour: CustomerComparisonBehaviour[];
  opportunities: CustomerComparisonOpportunity[];
  insights: CustomerInsight[];
  filterOptions: ExecutiveFilterOptions;
  usingDemoData: boolean;
  customerTypes: string[];
};
