import type { ExecutiveScoreboardKpi, TrendTone } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

function formatKpi(kpi: ExecutiveScoreboardKpi): string {
  return formatAnalyticsValue(kpi.value, kpi.format);
}

function trendClass(tone: TrendTone): string {
  return `ax-esi-trend--${tone}`;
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
}: {
  kpis: ExecutiveScoreboardKpi[];
}) {
  return (
    <div className="ax-esi-scoreboard">
      {kpis.map((kpi) => {
        const g = kpi.growthPercent;
        const up = kpi.tone === "up";
        const down = kpi.tone === "down";
        return (
          <article key={kpi.id} className="ax-exec-card ax-esi-kpi">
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
          </article>
        );
      })}
    </div>
  );
}
