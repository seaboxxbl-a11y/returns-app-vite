import type { ExecutiveScoreboardKpi, TrendTone } from "../../services/executive/executiveSalesIntelligenceTypes";
import type { ExecutiveDashboardFilters } from "../../services/executiveDashboardService";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import { useAnalyticsDrilldownOptional } from "../../context/AnalyticsDrilldownContext";
import AnalyticsRichTooltip from "../interactive/AnalyticsRichTooltip";

function formatKpi(kpi: ExecutiveScoreboardKpi): string {
  return formatAnalyticsValue(kpi.value, kpi.format);
}

function trendClass(tone: TrendTone): string {
  return `ax-esi-trend--${tone}`;
}

function kpiFormat(
  kpi: ExecutiveScoreboardKpi
): "currency" | "percent" | "integer" | "number" {
  if (kpi.format === "percent") return "percent";
  if (kpi.format === "integer") return "integer";
  if (kpi.format === "currency") return "currency";
  return "number";
}

function Sparkline({ points, tone }: { points: number[]; tone: TrendTone }) {
  const max = Math.max(...points, 1);
  const coords = points
    .map((v, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * 56;
      const y = 18 - (v / max) * 14;
      return `${x},${y}`;
    })
    .join(" ");
  const color =
    tone === "up" ? "#4ade80" : tone === "down" ? "#fb923c" : "#94a3b8";
  return (
    <svg width="56" height="20" viewBox="0 0 56 20" className="ax-esi-spark" aria-hidden>
      <polyline fill="none" stroke={color} strokeWidth="1.5" points={coords} />
    </svg>
  );
}

export default function ExecutiveScoreboard({
  kpis,
  filters,
}: {
  kpis: ExecutiveScoreboardKpi[];
  filters?: ExecutiveDashboardFilters;
}) {
  const drilldown = useAnalyticsDrilldownOptional();

  return (
    <div className="ax-esi-scoreboard">
      {kpis.map((kpi) => {
        const g = kpi.growthPercent;
        const up = kpi.tone === "up";
        const down = kpi.tone === "down";
        const fmt = kpiFormat(kpi);

        const inner = (
          <>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {kpi.label}
            </p>
            <p className="ax-esi-kpi-value mt-1 tabular-nums">{formatKpi(kpi)}</p>
            <p className="ax-esi-kpi-prev mt-0.5 tabular-nums">
              vs {formatAnalyticsValue(kpi.previousValue, kpi.format)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-1">
              <span
                className={`text-xs font-semibold tabular-nums ${trendClass(kpi.tone)}`}
              >
                {g == null
                  ? "—"
                  : `${up ? "▲" : down ? "▼" : "→"} ${Math.abs(g).toFixed(1)}%`}
              </span>
              <Sparkline points={kpi.sparkline} tone={kpi.tone} />
            </div>
          </>
        );

        return (
          <article
            key={kpi.id}
            className={`ax-exec-card ax-esi-kpi${drilldown ? " ax-kpi-drill" : ""}`}
          >
            <AnalyticsRichTooltip
              label={kpi.label}
              value={kpi.value}
              format={fmt}
              previousValue={kpi.previousValue}
              growthPercent={kpi.growthPercent}
              trendLabel="vs previous period"
              className="block w-full"
            >
              {drilldown ? (
                <button
                  type="button"
                  className="ax-kpi-clickable"
                  aria-label={`View details for ${kpi.label}`}
                  onClick={() =>
                    drilldown.openDrilldown({
                      kind: "kpi",
                      title: kpi.label,
                      kpi: {
                        id: kpi.id as never,
                        label: kpi.label,
                        value: kpi.value,
                        format: kpi.format,
                        previousValue: kpi.previousValue,
                        growthPercent: kpi.growthPercent,
                      },
                      filters,
                      summaryLines: [
                        { label: "Current", value: formatKpi(kpi) },
                        {
                          label: "Previous",
                          value: formatAnalyticsValue(
                            kpi.previousValue,
                            kpi.format
                          ),
                        },
                        ...(g != null
                          ? [{ label: "Change", value: `${g.toFixed(1)}%` }]
                          : []),
                      ],
                    })
                  }
                >
                  {inner}
                </button>
              ) : (
                inner
              )}
            </AnalyticsRichTooltip>
          </article>
        );
      })}
    </div>
  );
}
