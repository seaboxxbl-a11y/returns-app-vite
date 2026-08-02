/**
 * Analytics exports — packages calculation-engine results for the universal exporter.
 * Does not recalculate metrics. Respects current filters / comparison / table rows.
 */

import {
  ExportType,
  prepareExport,
} from "../../export";
import type { ExportRequest, ExportResult } from "../../export";
import type { AnalyticsResult } from "./query/queryTypes";
import type { ValidationSnapshot } from "./query/calculationEngine";

export type AnalyticsExportFormat = "excel" | "pdf" | "csv";

function kpiSummary(
  result: AnalyticsResult,
  comparisonLabel?: string | null
): { label: string; value: string | number }[] {
  const items = result.kpis.map((k) => {
    const cur = k.value;
    const prev =
      k.previousValue != null && Number.isFinite(k.previousValue)
        ? `  |  prev ${k.previousValue}`
        : "";
    return {
      label: k.label,
      value: `${cur}${prev}`,
    };
  });
  if (comparisonLabel) {
    items.unshift({ label: "Comparison", value: comparisonLabel });
  }
  return items;
}

function tableSheet(result: AnalyticsResult, name: string) {
  const columns = [
    { id: "group", label: "Group", format: "text" as const },
    { id: "netRevenue", label: "Net Revenue", format: "currency" as const },
    { id: "grossRevenue", label: "Revenue HT", format: "currency" as const },
    { id: "creditNotes", label: "Credit Notes", format: "currency" as const },
    { id: "margin", label: "Margin", format: "currency" as const },
    { id: "marginPercent", label: "Margin %", format: "percent" as const },
    { id: "quantity", label: "Quantity", format: "number" as const },
    { id: "tickets", label: "Tickets", format: "integer" as const },
    { id: "clients", label: "Customers", format: "integer" as const },
  ];
  const rows = result.tableReady.rows.map((r) => {
    const out: Record<string, string | number | null> = {
      group: String(r.group ?? r.key ?? ""),
    };
    for (const c of columns) {
      if (c.id === "group") continue;
      const v = r[c.id];
      out[c.id] = typeof v === "number" ? v : v == null ? null : Number(v) || 0;
    }
    return out;
  });
  return {
    name,
    columns,
    rows,
    totals: {
      group: "TOTAL",
      netRevenue: result.totals.netRevenue ?? 0,
      grossRevenue: result.totals.grossRevenue ?? 0,
      creditNotes: result.totals.creditNotes ?? 0,
      margin: result.totals.margin ?? 0,
      marginPercent: result.totals.marginPercent ?? 0,
      quantity: result.totals.quantity ?? 0,
      tickets: result.totals.tickets ?? 0,
      clients: result.totals.clients ?? 0,
    },
  };
}

export async function exportAnalyticsResult(options: {
  format: AnalyticsExportFormat;
  title: string;
  subtitle?: string;
  overview: AnalyticsResult;
  comparisonLabel?: string | null;
  validation?: ValidationSnapshot | null;
  extraSheets?: AnalyticsResult[];
  extraSheetNames?: string[];
}): Promise<ExportResult> {
  const type =
    options.format === "excel"
      ? ExportType.EXCEL
      : options.format === "pdf"
        ? ExportType.PDF
        : ExportType.CSV;

  const sheets = [tableSheet(options.overview, "Overview")];
  (options.extraSheets ?? []).forEach((r, i) => {
    sheets.push(
      tableSheet(r, options.extraSheetNames?.[i] ?? `Sheet ${i + 2}`)
    );
  });

  const request: ExportRequest = {
    type,
    meta: {
      title: options.title,
      subtitle: options.subtitle,
      generatedAt: new Date().toISOString(),
      periodLabel: options.comparisonLabel ?? undefined,
      templateId: "analyticsReport",
      showSummary: true,
      showTotals: true,
    },
    summary: kpiSummary(options.overview, options.comparisonLabel),
    sheets,
    fileName: `seaboxx-analytics-${options.format}-${Date.now()}`,
  };

  return prepareExport(request);
}
