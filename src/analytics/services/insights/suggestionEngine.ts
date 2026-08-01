/**
 * Suggested questions for Insights UI (Sprint A9).
 */

import type { Suggestion } from "../../models/insights/Suggestion";

export const INSIGHTS_EXAMPLES: Suggestion[] = [
  {
    id: "ex-moet",
    label: "Show Moët sales this year",
    question: "Show Moët sales this year",
    category: "Brand",
  },
  {
    id: "ex-top20",
    label: "Top 20 customers",
    question: "Top 20 customers",
    category: "Ranking",
  },
  {
    id: "ex-compare",
    label: "Compare 2025 vs 2026",
    question: "Compare 2025 vs 2026",
    category: "Comparison",
  },
  {
    id: "ex-best-rep",
    label: "Best salesperson this month",
    question: "Best salesperson this month",
    category: "Ranking",
  },
  {
    id: "ex-worst-supplier",
    label: "Worst performing supplier",
    question: "Worst performing supplier",
    category: "Ranking",
  },
  {
    id: "ex-hotels",
    label: "Hotels buying champagne",
    question: "Hotels buying champagne",
    category: "Segment",
  },
  {
    id: "ex-invoices",
    label: "Invoices above Rs100000",
    question: "Invoices above Rs100000",
    category: "Invoices",
  },
  {
    id: "ex-cn",
    label: "Credit notes this month",
    question: "Credit notes this month",
    category: "Credit Notes",
  },
  {
    id: "ex-stopped",
    label: "Customers who stopped buying",
    question: "Customers who stopped buying",
    category: "Churn",
  },
  {
    id: "ex-wh",
    label: "Revenue by warehouse",
    question: "Revenue by warehouse",
    category: "Warehouse",
  },
  {
    id: "ex-margin-sup",
    label: "Margin by supplier",
    question: "Margin by supplier",
    category: "Margin",
  },
  {
    id: "ex-whisky",
    label: "Top whisky brands",
    question: "Top whisky brands",
    category: "Brand",
  },
];

export function listInsightSuggestions(): Suggestion[] {
  return [...INSIGHTS_EXAMPLES];
}

export function suggestFollowUps(question: string): Suggestion[] {
  const q = question.toLowerCase();
  const pool = listInsightSuggestions();
  if (/\bcustomer/.test(q)) {
    return pool.filter((s) => /customer/i.test(s.question)).slice(0, 4);
  }
  if (/\bsupplier/.test(q)) {
    return pool.filter((s) => /supplier/i.test(s.question)).slice(0, 4);
  }
  if (/\bmargin/.test(q)) {
    return pool.filter((s) => /margin/i.test(s.question)).slice(0, 4);
  }
  return pool.slice(0, 6);
}
