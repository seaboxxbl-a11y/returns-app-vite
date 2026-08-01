/**
 * Built-in comparison presets (Sprint A7).
 */

import type { ComparisonRequest } from "./ComparisonRequest";

export type ComparisonPreset = {
  id: string;
  name: string;
  description: string;
  request: ComparisonRequest;
};

export const BUILTIN_COMPARISON_PRESETS: ComparisonPreset[] = [
  {
    id: "preset-month-vs-month",
    name: "This Month vs Last Month",
    description: "Revenue and margin — current month against previous.",
    request: {
      mode: "periodVsPeriod",
      periodA: { preset: "thisMonth", label: "This Month" },
      periodB: { preset: "lastMonth", label: "Last Month" },
      metrics: ["revenue", "margin", "marginPercent", "growthPercent"],
      dimensions: ["month"],
      filtersA: {},
      filtersB: {},
      limit: 24,
    },
  },
  {
    id: "preset-year-vs-year",
    name: "This Year vs Last Year",
    description: "Annual performance comparison.",
    request: {
      mode: "periodVsPeriod",
      periodA: { preset: "thisYear", label: "This Year" },
      periodB: { preset: "lastYear", label: "Last Year" },
      metrics: ["revenue", "margin", "invoices", "growthPercent"],
      dimensions: ["month"],
      filtersA: {},
      filtersB: {},
      limit: 24,
    },
  },
  {
    id: "preset-margin-by-supplier",
    name: "Margin by Supplier",
    description: "Supplier margin this month vs last month.",
    request: {
      name: "Margin by Supplier",
      mode: "periodVsPeriod",
      periodA: { preset: "thisMonth", label: "This Month" },
      periodB: { preset: "lastMonth", label: "Last Month" },
      metrics: ["margin", "marginPercent", "revenue", "quantity"],
      dimensions: ["supplier"],
      filtersA: {},
      filtersB: {},
      limit: 40,
    },
  },
  {
    id: "preset-top-champagne-customers",
    name: "Top Champagne Customers",
    description: "Customers with champagne collection focus.",
    request: {
      name: "Top Champagne Customers",
      mode: "periodVsPeriod",
      periodA: { preset: "thisMonth", label: "This Month" },
      periodB: { preset: "lastMonth", label: "Last Month" },
      metrics: ["revenue", "margin", "customers", "averageInvoice"],
      dimensions: ["customer", "collection"],
      filtersA: { collections: ["Champagne", "Premium", "Reserve"] },
      filtersB: {},
      limit: 30,
    },
  },
  {
    id: "preset-weekly-sales",
    name: "Weekly Sales",
    description: "This week vs last week by day.",
    request: {
      name: "Weekly Sales",
      mode: "periodVsPeriod",
      periodA: { preset: "thisWeek", label: "This Week" },
      periodB: { preset: "lastWeek", label: "Last Week" },
      metrics: ["revenue", "invoices", "quantity", "growthPercent"],
      dimensions: ["day"],
      filtersA: {},
      filtersB: {},
      limit: 14,
    },
  },
  {
    id: "preset-monthly-product-review",
    name: "Monthly Product Review",
    description: "Products × brands this month vs last.",
    request: {
      name: "Monthly Product Review",
      mode: "periodVsPeriod",
      periodA: { preset: "thisMonth", label: "This Month" },
      periodB: { preset: "lastMonth", label: "Last Month" },
      metrics: ["revenue", "margin", "quantity", "cases", "bottles"],
      dimensions: ["product", "brand"],
      filtersA: {},
      filtersB: {},
      limit: 50,
    },
  },
];
