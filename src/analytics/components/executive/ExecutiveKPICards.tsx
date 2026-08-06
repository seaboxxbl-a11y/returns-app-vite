/**
 * Executive KPI cards — display query KPIs only (Sprint A6).
 * Phase 5: clickable drill-down + rich hover tooltips.
 */

import type { AnalyticsKPI } from "../../services/query/queryTypes";
import type { ExecutiveDashboardFilters } from "../../services/executiveDashboardService";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsDrilldownOptional } from "../../context/AnalyticsDrilldownContext";
import AnalyticsRichTooltip from "../interactive/AnalyticsRichTooltip";

type Props = {
  kpis: AnalyticsKPI[];
  comparisonLabel?: string | null;
  filters?: ExecutiveDashboardFilters;
};

const ORDER = [
  "netRevenue",
  "grossRevenue",
  "creditNotes",
  "margin",
  "marginPercent",
  "invoices",
  "tickets",
  "clients",
  "averageTicket",
  "quantity",
];

const TITLES: Record<string, string> = {
  netRevenue: "Net Revenue",
  grossRevenue: "Revenue HT",
  creditNotes: "Credit Notes",
  margin: "Margin",
  marginPercent: "Margin %",
  invoices: "Invoices",
  tickets: "Tickets",
  clients: "Active Customers",
  averageTicket: "Average Basket",
  quantity: "Quantity Sold",
};

function formatValue(kpi: AnalyticsKPI, value: number): string {
  if (kpi.format === "percent") return formatAnalyticsValue(value, "percent");
  if (kpi.format === "integer") return formatAnalyticsValue(value, "integer");
  if (kpi.format === "currency") return formatAnalyticsValue(value, "currency");
  if (String(kpi.id) === "quantity") {
    return formatAnalyticsValue(value, "quantity");
  }
  return formatAnalyticsValue(value, "number");
}

function kpiFormat(
  kpi: AnalyticsKPI
): "currency" | "percent" | "integer" | "number" | "quantity" {
  if (kpi.format === "percent") return "percent";
  if (kpi.format === "integer") return "integer";
  if (kpi.format === "currency") return "currency";
  if (String(kpi.id) === "quantity") return "quantity";
  return "number";
}

export default function ExecutiveKPICards({
  kpis,
  comparisonLabel,
  filters,
}: Props) {
  const drilldown = useAnalyticsDrilldownOptional();
  const byId = new Map(kpis.map((k) => [k.id, k]));
  const ordered = ORDER.map((id) => byId.get(id)).filter(
    Boolean
  ) as AnalyticsKPI[];

  return (
    <div className="space-y-2">
      {comparisonLabel && (
        <p className="text-xs text-amber-200/90">
          Comparison: {comparisonLabel} — current vs previous on each card
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {ordered.map((kpi) => {
          const growth = kpi.growthPercent;
          const up = growth != null && growth >= 0;
          const down = growth != null && growth < 0;
          const hasPrev =
            kpi.previousValue != null && Number.isFinite(kpi.previousValue);
          const title = TITLES[String(kpi.id)] || kpi.label;
          const fmt = kpiFormat(kpi);

          const card = (
            <article
              key={String(kpi.id)}
              className={`ax-exec-card ax-exec-kpi group${
                drilldown ? " ax-kpi-drill" : ""
              }`}
            >
              <AnalyticsRichTooltip
                label={title}
                value={kpi.value}
                format={fmt}
                previousValue={kpi.previousValue}
                growthPercent={kpi.growthPercent}
                trendLabel={comparisonLabel ? "vs previous period" : "Change"}
                className="block w-full"
              >
                {drilldown ? (
                  <button
                    type="button"
                    className="ax-kpi-clickable"
                    aria-label={`View details for ${title}`}
                    onClick={() =>
                      drilldown.openDrilldown({
                        kind: "kpi",
                        title,
                        subtitle: kpi.label,
                        kpi,
                        kpis: ordered,
                        filters,
                        summaryLines: [
                          { label: "Current", value: formatValue(kpi, kpi.value) },
                          ...(hasPrev
                            ? [
                                {
                                  label: "Previous",
                                  value: formatValue(
                                    kpi,
                                    kpi.previousValue as number
                                  ),
                                },
                              ]
                            : []),
                          ...(growth != null
                            ? [
                                {
                                  label: "Change",
                                  value: `${up ? "+" : ""}${growth.toFixed(1)}%`,
                                },
                              ]
                            : []),
                        ],
                      })
                    }
                  >
                    <KpiCardBody
                      title={title}
                      kpi={kpi}
                      hasPrev={hasPrev}
                      up={up}
                      down={down}
                      growth={growth}
                      formatValue={formatValue}
                    />
                  </button>
                ) : (
                  <KpiCardBody
                    title={title}
                    kpi={kpi}
                    hasPrev={hasPrev}
                    up={up}
                    down={down}
                    growth={growth}
                    formatValue={formatValue}
                  />
                )}
              </AnalyticsRichTooltip>
            </article>
          );
          return card;
        })}
      </div>
    </div>
  );
}

function KpiCardBody({
  title,
  kpi,
  hasPrev,
  up,
  down,
  growth,
  formatValue,
}: {
  title: string;
  kpi: AnalyticsKPI;
  hasPrev: boolean;
  up: boolean;
  down: boolean;
  growth: number | null | undefined;
  formatValue: (kpi: AnalyticsKPI, value: number) => string;
}) {
  return (
    <>
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
        {title}
      </p>
      <p className="mt-2 text-xl font-semibold tabular-nums text-slate-50">
        {formatValue(kpi, kpi.value)}
      </p>
      {hasPrev && (
        <p className="mt-1 text-sm tabular-nums text-slate-400">
          vs {formatValue(kpi, kpi.previousValue as number)}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
            up
              ? "text-emerald-400"
              : down
                ? "text-rose-400"
                : "text-slate-500"
          }`}
        >
          {growth == null
            ? "—"
            : `${up ? "▲" : "▼"} ${Math.abs(growth).toFixed(1)}%`}
        </span>
        <Sparkline positive={up || growth == null} />
      </div>
    </>
  );
}

/** Decorative sparkline — visual only; values come from KPI cards. */
function Sparkline({ positive }: { positive: boolean }) {
  const color = positive ? "#34d399" : "#fb7185";
  return (
    <svg
      width="56"
      height="20"
      viewBox="0 0 56 20"
      aria-hidden
      className="opacity-70"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        points={
          positive
            ? "0,14 8,12 16,13 24,9 32,10 40,6 48,7 56,3"
            : "0,4 8,6 16,5 24,9 32,8 40,12 48,11 56,15"
        }
      />
    </svg>
  );
}
