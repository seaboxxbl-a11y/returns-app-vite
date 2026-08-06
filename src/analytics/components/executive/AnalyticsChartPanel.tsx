/**
 * Reusable analytics chart panel — metric switch, top-N, search, expand,
 * professional PNG/PDF report export, drill-down.
 * All values come from AnalyticsResult (metric engine) — no KPI recalculation.
 */

import { useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { buildReportTitle } from "../../branding/seaboxxBrand";
import {
  exportChartReportPdf,
  exportChartReportPng,
} from "../../services/chartReportExport";
import {
  applyTopN,
  CHART_METRICS,
  chartMetricDef,
  type ChartTopN,
} from "../../services/query/chartMetricEngine";
import { groupKeyForRow } from "../../services/query/groupEngine";
import type {
  AnalyticsFactRow,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsResult,
} from "../../services/query/queryTypes";
import {
  formatAnalyticsValue,
  type AnalyticsFormatKind,
} from "../../utils/formatAnalytics";
import { useAnalyticsDrilldownOptional } from "../../context/AnalyticsDrilldownContext";

const COLORS = [
  "#22d3ee",
  "#34d399",
  "#a78bfa",
  "#fbbf24",
  "#fb7185",
  "#60a5fa",
  "#2dd4bf",
  "#c084fc",
];

const tooltipStyle = {
  background: "#0f172a",
  border: "1px solid #334155",
  borderRadius: 8,
  fontSize: 12,
};

const GROUP_LABELS: Partial<Record<AnalyticsGroupId, string>> = {
  month: "Month",
  customer: "Customer",
  supplier: "Supplier",
  product: "Product",
  collection: "Collection",
  customerType: "Customer Type",
  category: "Sales Channel",
  productGroup: "Rayon",
  brand: "Brand",
  salesperson: "Sales Channel",
};

export type AnalyticsChartKind = "bar" | "line" | "pie";

export type ChartExportContext = {
  periodLabel?: string | null;
  filtersLabel?: string | null;
  comparisonLabel?: string | null;
};

type Props = {
  title: string;
  result: AnalyticsResult;
  groupBy: AnalyticsGroupId;
  facts: AnalyticsFactRow[];
  defaultMetric?: AnalyticsMetricId;
  chartKind?: AnalyticsChartKind;
  comparisonLabel?: string | null;
  exportContext?: ChartExportContext | null;
  /** Optional chart plot height (px). Desktop default 260; mobile may pass 320+. */
  chartHeight?: number;
};

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function rowsToCsv(
  rows: { name: string; value: number }[],
  metricLabel: string
): string {
  const header = `Group,${metricLabel}\n`;
  const body = rows
    .map((r) => `"${String(r.name).replace(/"/g, '""')}",${r.value}`)
    .join("\n");
  return header + body;
}

function isUnknownLabel(name: string): boolean {
  const n = name.trim().toLowerCase();
  return !n || n === "unknown";
}

export default function AnalyticsChartPanel({
  title,
  result,
  groupBy,
  facts,
  defaultMetric = "netRevenue",
  chartKind = "bar",
  comparisonLabel,
  exportContext,
  chartHeight = 260,
}: Props) {
  const [metric, setMetric] = useState<AnalyticsMetricId>(defaultMetric);
  const [topN, setTopN] = useState<ChartTopN>(10);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [zoomRange, setZoomRange] = useState<{ start: number; end: number } | null>(
    null
  );
  const drilldown = useAnalyticsDrilldownOptional();
  const chartRef = useRef<HTMLDivElement>(null);

  const def = chartMetricDef(metric) ?? CHART_METRICS[0];
  const formatKind: AnalyticsFormatKind = def.format;
  const dimensionLabel = GROUP_LABELS[groupBy] ?? title;

  const reportTitle = useMemo(() => {
    const topish =
      groupBy === "customer" ||
      groupBy === "product" ||
      groupBy === "supplier";
    return buildReportTitle(def.label, dimensionLabel, {
      top: topish,
      byQuantity: metric === "quantity",
    });
  }, [def.label, dimensionLabel, groupBy, metric]);

  const chartRows = useMemo(() => {
    const points = result.series[0]?.points ?? [];
    let rows = points.map((p) => ({
      key: p.key,
      name: p.label,
      value: p.values[metric] ?? 0,
      valuePrev: p.previousValues?.[metric] ?? 0,
      hasPrev: Boolean(p.previousValues),
    }));
    rows = rows.filter((r) => !isUnknownLabel(r.name));
    const q = search.trim().toLowerCase();
    if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q));
    return applyTopN(rows, topN);
  }, [result, metric, topN, search]);

  const dual =
    Boolean(comparisonLabel) || chartRows.some((r) => r.hasPrev && r.valuePrev);

  const visibleRows = useMemo(() => {
    if (!zoomRange || chartKind === "pie") return chartRows;
    return chartRows.slice(zoomRange.start, zoomRange.end + 1);
  }, [chartRows, zoomRange, chartKind]);

  const height = expanded ? Math.max(480, chartHeight) : chartHeight;

  const onSliceClick = (name: string) => {
    const row = chartRows.find((r) => r.name === name);
    if (!row) return;
    if (drilldown) {
      drilldown.openDrilldown({
        kind: "chart",
        title: `${title} → ${row.name}`,
        key: row.key,
        label: row.name,
        chartFacts: facts.filter((f) => {
          const g = groupKeyForRow(f, groupBy);
          return g.key === row.key || g.label === row.name;
        }),
        metricLabel: def.label,
        summaryLines: [
          { label: def.label, value: formatAnalyticsValue(row.value, formatKind) },
          ...(row.hasPrev
            ? [
                {
                  label: "Previous",
                  value: formatAnalyticsValue(row.valuePrev, formatKind),
                },
              ]
            : []),
        ],
      });
    }
  };

  const resetZoom = () => setZoomRange(null);

  const exportCsv = () => {
    downloadText(
      `${title.replace(/\s+/g, "_")}_${metric}.csv`,
      rowsToCsv(chartRows, def.label),
      "text/csv;charset=utf-8"
    );
  };

  const runReportExport = async (format: "png" | "pdf") => {
    if (!chartRows.length) return;
    setExportBusy(true);
    try {
      const kpiSum = chartRows.reduce((s, r) => s + (r.value || 0), 0);
      const payload = {
        meta: {
          reportTitle,
          periodLabel: exportContext?.periodLabel ?? "All Data",
          filtersLabel: exportContext?.filtersLabel ?? "None",
          comparisonLabel:
            exportContext?.comparisonLabel ?? comparisonLabel ?? "None",
          generatedAt: new Date(),
        },
        metricLabel: def.label,
        rows: chartRows.map((r) => ({ name: r.name, value: r.value })),
        kpiValue: kpiSum,
        kpiFormat:
          formatKind === "percent"
            ? ("percent" as const)
            : formatKind === "integer"
              ? ("integer" as const)
              : formatKind === "number"
                ? ("number" as const)
                : ("currency" as const),
      };
      if (format === "png") await exportChartReportPng(payload);
      else await exportChartReportPdf(payload);
    } finally {
      setExportBusy(false);
    }
  };

  return (
    <article
      className={`ax-exec-card flex flex-col ${
        expanded ? "fixed inset-4 z-50 overflow-auto lg:inset-10" : ""
      }`}
    >
      {expanded && (
        <button
          type="button"
          className="absolute right-3 top-3 rounded bg-slate-800 px-2 py-1 text-xs text-slate-200"
          onClick={() => setExpanded(false)}
        >
          Close
        </button>
      )}

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="mr-auto min-w-0">
          <h3 className="ax-chart-panel-title">{title}</h3>
          <p className="truncate text-[10px] text-slate-500">{reportTitle}</p>
        </div>
        <select
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
          value={metric}
          onChange={(e) => setMetric(e.target.value as AnalyticsMetricId)}
          aria-label="Chart metric"
        >
          {CHART_METRICS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <select
          className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
          value={String(topN)}
          onChange={(e) => {
            const v = e.target.value;
            setTopN(v === "all" ? "all" : (Number(v) as ChartTopN));
          }}
          aria-label="Top N"
        >
          <option value="10">Top 10</option>
          <option value="20">Top 20</option>
          <option value="50">Top 50</option>
          <option value="100">Top 100</option>
          <option value="all">Show All</option>
        </select>
        <input
          className="w-28 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="ax-chart-toolbar-btn"
          onClick={() => setShowLegend((x) => !x)}
          aria-pressed={showLegend}
        >
          Legend
        </button>
        {chartKind !== "pie" && chartRows.length > 4 && (
          <button
            type="button"
            className="ax-chart-toolbar-btn"
            disabled={!zoomRange}
            onClick={resetZoom}
          >
            Reset zoom
          </button>
        )}
        <button
          type="button"
          className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300"
          onClick={() => setExpanded((x) => !x)}
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
        <button
          type="button"
          className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300"
          onClick={exportCsv}
        >
          CSV
        </button>
        <button
          type="button"
          disabled={exportBusy || !chartRows.length}
          className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300 disabled:opacity-40"
          onClick={() => void runReportExport("png")}
        >
          PNG
        </button>
        <button
          type="button"
          disabled={exportBusy || !chartRows.length}
          className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300 disabled:opacity-40"
          onClick={() => void runReportExport("pdf")}
        >
          PDF
        </button>
      </div>

      <div
        ref={chartRef}
        className="w-full"
        style={{ minHeight: chartHeight }}
      >
        {!chartRows.length ? (
          <div
            className="flex items-center justify-center text-sm text-slate-500"
            style={{ height: chartHeight }}
          >
            No chart data for the current filters.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            {chartKind === "line" ? (
              <LineChart data={visibleRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) =>
                    formatAnalyticsValue(Number(v ?? 0), formatKind)
                  }
                />
                {showLegend && <Legend />}
                <Line
                  type="monotone"
                  dataKey="value"
                  name={def.label}
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive
                  animationDuration={600}
                  activeDot={{
                    r: 5,
                    onClick: (
                      _: unknown,
                      payload: { payload?: { name?: string } }
                    ) => onSliceClick(String(payload?.payload?.name ?? "")),
                  }}
                />
                {dual && (
                  <Line
                    type="monotone"
                    dataKey="valuePrev"
                    name="Period B"
                    stroke="#64748b"
                    strokeWidth={2}
                    isAnimationActive
                  />
                )}
                {chartRows.length > 8 && (
                  <Brush
                    dataKey="name"
                    height={24}
                    stroke="#334155"
                    fill="#0f172a"
                    onChange={(r) => {
                      if (r.startIndex != null && r.endIndex != null) {
                        setZoomRange({ start: r.startIndex, end: r.endIndex });
                      }
                    }}
                  />
                )}
              </LineChart>
            ) : chartKind === "pie" ? (
              <PieChart>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) =>
                    formatAnalyticsValue(Number(v ?? 0), formatKind)
                  }
                />
                <Pie
                  data={visibleRows}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={expanded ? 160 : 90}
                  isAnimationActive
                  onClick={(d) => onSliceClick(String(d.name ?? ""))}
                >
                  {visibleRows.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                {showLegend && <Legend />}
              </PieChart>
            ) : (
              <BarChart data={visibleRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) =>
                    formatAnalyticsValue(Number(v ?? 0), formatKind)
                  }
                />
                {showLegend && <Legend />}
                <Bar
                  dataKey="value"
                  name={def.label}
                  fill="#22d3ee"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  isAnimationActive
                  animationDuration={600}
                  onClick={(d) =>
                    onSliceClick(String((d as { name?: string }).name ?? ""))
                  }
                >
                  {visibleRows.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
                {dual && (
                  <Bar
                    dataKey="valuePrev"
                    name="Period B"
                    fill="#64748b"
                    radius={[4, 4, 0, 0]}
                    isAnimationActive
                  />
                )}
                {chartRows.length > 8 && (
                  <Brush
                    dataKey="name"
                    height={24}
                    stroke="#334155"
                    fill="#0f172a"
                    onChange={(r) => {
                      if (r.startIndex != null && r.endIndex != null) {
                        setZoomRange({ start: r.startIndex, end: r.endIndex });
                      }
                    }}
                  />
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </article>
  );
}
