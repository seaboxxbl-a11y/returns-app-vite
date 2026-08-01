/**
 * Report Builder orchestration (Sprint A8).
 * Builds AnalyticsQuery and calls runAnalyticsQuery() — no business math.
 * V/R credit-note signing remains entirely inside the Query Engine.
 */

import type { ReportDefinition } from "../../models/reports/ReportDefinition";
import type { ReportFilter } from "../../models/reports/ReportFilter";
import { getReportGroup } from "../../models/reports/ReportGroup";
import { getReportMetric } from "../../models/reports/ReportMetric";
import type {
  ReportExportModel,
  ReportResult,
  ReportResultMeta,
} from "../../models/reports/ReportResult";
import { REPORT_TYPES } from "../../models/reports/ReportDefinition";
import { buildExecutiveDemoFacts } from "../executiveDashboardService";
import { runAnalyticsQuery } from "../query/queryEngine";
import type {
  AnalyticsFactRow,
  AnalyticsFilter,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsQuery,
} from "../query/queryTypes";
import { prepareReportExport } from "./reportExportPreparation";
import { pushReportHistory } from "./reportHistoryService";
import { validateReportDefinition } from "./reportValidation";

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function resolveDateFilters(filters: ReportFilter, now = new Date()): AnalyticsFilter {
  const today = iso(now);
  const preset = filters.datePreset ?? "thisMonth";

  if (preset === "custom") {
    return {
      dateFrom: filters.dateFrom || null,
      dateTo: filters.dateTo || today,
      datePreset: "custom",
    };
  }

  if (preset === "lastMonth") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { dateFrom: iso(start), dateTo: iso(end), datePreset: "custom" };
  }

  if (preset === "thisQuarter") {
    const q = Math.floor(now.getMonth() / 3) * 3;
    return {
      dateFrom: iso(new Date(now.getFullYear(), q, 1)),
      dateTo: today,
      datePreset: "quarter",
    };
  }

  if (preset === "thisYear") {
    return {
      dateFrom: iso(new Date(now.getFullYear(), 0, 1)),
      dateTo: today,
      datePreset: "year",
    };
  }

  return {
    dateFrom: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
    dateTo: today,
    datePreset: "month",
  };
}

/**
 * Maps report filters to engine filters.
 * Document scope / V-R rules are NOT applied here — Query Engine owns signing.
 * Invoice prefix is passed as searchText so the engine can match invoice numbers.
 */
export function buildAnalyticsFilterFromReport(
  filters: ReportFilter
): AnalyticsFilter {
  const datePart = resolveDateFilters(filters);
  const searchParts = [
    filters.searchText?.trim(),
    filters.invoicePrefix?.trim(),
  ].filter(Boolean);

  return {
    ...datePart,
    customers: filters.customers,
    suppliers: filters.suppliers,
    brands: filters.brands,
    customerCategories: filters.categories,
    productGroups: filters.categories,
    salespersons: filters.salespersons,
    warehouses: filters.warehouses,
    products: filters.products,
    searchText: searchParts.length ? searchParts.join(" ") : null,
    stockOnly: false,
  };
}

export function mapReportMetrics(
  definition: ReportDefinition
): AnalyticsMetricId[] {
  const set = new Set<AnalyticsMetricId>();
  for (const id of definition.metrics) {
    const m = getReportMetric(id);
    if (m) set.add(m.engineMetric);
  }

  // Report-type hints — still only engine metrics, no local math.
  if (definition.reportType === "stock") set.add("stock");
  if (definition.reportType === "payment") set.add("payments");
  if (definition.reportType === "creditNote") set.add("creditNotes");
  if (definition.reportType === "invoice") {
    set.add("invoices");
    set.add("netRevenue");
  }

  if (set.size === 0) {
    set.add("netRevenue");
    set.add("margin");
  }
  return Array.from(set);
}

export function mapReportGroups(
  definition: ReportDefinition
): AnalyticsGroupId[] {
  const groups: AnalyticsGroupId[] = [];
  const seen = new Set<AnalyticsGroupId>();
  for (const id of definition.groups) {
    const g = getReportGroup(id);
    if (g && !seen.has(g.engineGroup)) {
      seen.add(g.engineGroup);
      groups.push(g.engineGroup);
    }
  }
  return groups.length ? groups : ["month"];
}

export function buildAnalyticsQueryFromReport(
  definition: ReportDefinition
): AnalyticsQuery {
  return {
    id: definition.id,
    metrics: mapReportMetrics(definition),
    groupBy: mapReportGroups(definition),
    filters: buildAnalyticsFilterFromReport(definition.filters),
    comparison: "none",
    limit: definition.limit ?? 100,
  };
}

function periodLabel(filters: ReportFilter): string {
  if (filters.datePreset === "custom" && filters.dateFrom && filters.dateTo) {
    return `${filters.dateFrom} → ${filters.dateTo}`;
  }
  const map: Record<string, string> = {
    thisMonth: "This Month",
    lastMonth: "Last Month",
    thisQuarter: "This Quarter",
    thisYear: "This Year",
    custom: "Custom Range",
  };
  return map[filters.datePreset ?? "thisMonth"] ?? "This Month";
}

function describeFilters(filters: ReportFilter): string[] {
  const lines: string[] = [];
  lines.push(`Period: ${periodLabel(filters)}`);
  if (filters.customers?.length) lines.push(`Customers: ${filters.customers.join(", ")}`);
  if (filters.suppliers?.length) lines.push(`Suppliers: ${filters.suppliers.join(", ")}`);
  if (filters.brands?.length) lines.push(`Brands: ${filters.brands.join(", ")}`);
  if (filters.categories?.length) lines.push(`Categories: ${filters.categories.join(", ")}`);
  if (filters.salespersons?.length) {
    lines.push(`Salespersons: ${filters.salespersons.join(", ")}`);
  }
  if (filters.warehouses?.length) lines.push(`Warehouses: ${filters.warehouses.join(", ")}`);
  if (filters.products?.length) lines.push(`Products: ${filters.products.join(", ")}`);
  if (filters.invoicePrefix) lines.push(`Invoice prefix search: ${filters.invoicePrefix}`);
  if (filters.documentScope && filters.documentScope !== "all") {
    lines.push(
      `Document scope (intent): ${filters.documentScope} — signing by Query Engine`
    );
  }
  if (filters.includeCreditNotes !== false) {
    lines.push("Credit notes included via Query Engine (V+/R−)");
  }
  return lines;
}

export type RunReportOptions = {
  facts?: AnalyticsFactRow[];
  generatedBy?: string;
  skipHistory?: boolean;
};

export async function runReportBuilder(
  definition: ReportDefinition,
  options: RunReportOptions = {}
): Promise<ReportResult> {
  const validation = validateReportDefinition(definition);
  if (!validation.ok) {
    throw new Error(validation.issues.map((i) => i.message).join(" "));
  }

  const query = buildAnalyticsQueryFromReport(definition);
  let engineResult = await runAnalyticsQuery(query, { facts: options.facts });
  let usingDemoData = Boolean(options.facts);

  if (!options.facts && engineResult.summary.filteredRowCount === 0) {
    engineResult = await runAnalyticsQuery(query, {
      facts: buildExecutiveDemoFacts(),
    });
    usingDemoData = true;
  }

  const typeLabel =
    REPORT_TYPES.find((t) => t.id === definition.reportType)?.label ??
    definition.reportType;

  const meta: ReportResultMeta = {
    title: definition.layout.titleOverride || definition.name || typeLabel,
    periodLabel: periodLabel(definition.filters),
    appliedFilters: describeFilters(definition.filters),
    generatedAt: new Date().toISOString(),
    generatedBy: options.generatedBy || "Analytics User",
    usingDemoData,
    reportType: typeLabel,
  };

  if (!options.skipHistory) {
    pushReportHistory({
      definition,
      usingDemoData,
      durationMs: engineResult.meta.durationMs,
    });
  }

  return { definition, engineResult, meta };
}

export function toExportModel(result: ReportResult): ReportExportModel {
  return prepareReportExport(result);
}

export { validateReportDefinition } from "./reportValidation";
