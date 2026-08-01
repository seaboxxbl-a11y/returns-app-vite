/**
 * Format engine results into insight cards / summary (Sprint A9).
 * Display formatting only — no business recalculation.
 */

import type { BusinessIntent } from "../../models/insights/BusinessIntent";
import type { InsightCard } from "../../models/insights/InsightCard";
import type { ResolvedFilter } from "../../models/insights/ResolvedFilter";
import type { AnalyticsResult } from "../query/queryTypes";
import {
  createEmptyReportDefinition,
  type ReportDefinition,
} from "../../models/reports/ReportDefinition";
import type { ReportExportModel } from "../../models/reports/ReportResult";
import { prepareReportExport } from "../reports/reportExportPreparation";
import type { ReportResult } from "../../models/reports/ReportResult";

function fmtCurrency(n: number): string {
  return new Intl.NumberFormat("en-MU", {
    style: "currency",
    currency: "MUR",
    maximumFractionDigits: 0,
  }).format(n);
}

function fmtNumber(n: number): string {
  return new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(n);
}

export function formatInsightCards(
  result: AnalyticsResult,
  intent: BusinessIntent
): InsightCard[] {
  const cards: InsightCard[] = [];
  for (const kpi of result.kpis.slice(0, 6)) {
    const value =
      kpi.format === "currency"
        ? fmtCurrency(kpi.value)
        : kpi.format === "percent"
          ? `${kpi.value.toFixed(1)}%`
          : fmtNumber(kpi.value);
    let tone: InsightCard["tone"] = "neutral";
    if (kpi.growthPercent != null) {
      tone = kpi.growthPercent >= 0 ? "positive" : "negative";
    }
    if (kpi.isNegativeImpact) tone = "negative";
    cards.push({
      id: String(kpi.id),
      title: kpi.label,
      value,
      subtitle:
        kpi.growthPercent != null
          ? `${kpi.growthPercent >= 0 ? "+" : ""}${kpi.growthPercent.toFixed(1)}% vs prior`
          : intent.kind,
      tone,
    });
  }
  return cards;
}

export function formatInsightSummary(input: {
  question: string;
  intent: BusinessIntent;
  filters: ResolvedFilter;
  result: AnalyticsResult;
  usingDemoData: boolean;
}): string {
  const { question, intent, filters, result, usingDemoData } = input;
  const net = result.totals.netRevenue ?? result.totals.revenue;
  const parts = [
    `Interpreted “${question.trim()}” as ${intent.kind}`,
    filters.date?.label ? `for ${filters.date.label}` : null,
    net != null ? `· Net revenue ${fmtCurrency(net)}` : null,
    `· ${result.summary.groupCount} groups`,
    `· ${result.summary.filteredRowCount} rows`,
    result.meta.creditNotesApplied ? "· credit notes signed by Query Engine" : null,
    usingDemoData ? "· demo data" : null,
  ];
  return parts.filter(Boolean).join(" ");
}

/**
 * Build a ReportExportModel from Insights so Report Builder export path can reuse it.
 */
export function insightsToExportModel(input: {
  question: string;
  result: AnalyticsResult;
  filters: ResolvedFilter;
  generatedBy?: string;
}): ReportExportModel {
  const definition: ReportDefinition = {
    ...createEmptyReportDefinition(),
    name: `Insights: ${input.question.slice(0, 80)}`,
    reportType: "sales",
    metrics: ["netRevenue", "margin", "invoices"],
    groups: ["month"],
    filters: {
      dateFrom: input.filters.date?.dateFrom,
      dateTo: input.filters.date?.dateTo,
      datePreset: "custom",
      customers: input.filters.customers,
      suppliers: input.filters.suppliers,
      brands: input.filters.brands,
      categories: input.filters.categories,
      salespersons: input.filters.salespersons,
      warehouses: input.filters.warehouses,
      products: input.filters.products,
      invoicePrefix: input.filters.invoicePrefix,
      includeCreditNotes: true,
      documentScope: "all",
    },
    layout: {
      ...createEmptyReportDefinition().layout,
      titleOverride: `Insights: ${input.question.slice(0, 80)}`,
    },
  };

  const reportResult: ReportResult = {
    definition,
    engineResult: input.result,
    meta: {
      title: definition.name,
      periodLabel: input.filters.date?.label ?? "Custom",
      appliedFilters: [
        input.filters.date?.label ? `Period: ${input.filters.date.label}` : "",
        "Source: Seaboxx Insights",
        "Credit notes: Query Engine (V+/R−)",
      ].filter(Boolean),
      generatedAt: new Date().toISOString(),
      generatedBy: input.generatedBy || "Seaboxx Insights",
      usingDemoData: false,
      reportType: "Insights",
    },
  };

  return prepareReportExport(reportResult);
}
