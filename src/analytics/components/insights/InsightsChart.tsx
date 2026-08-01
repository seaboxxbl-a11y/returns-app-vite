import type { InsightsResponse } from "../../models/insights/InsightsResponse";

type Props = {
  response: InsightsResponse;
};

export default function InsightsChart({ response }: Props) {
  const { categories, series } = response.engineResult.chartReady;
  if (!categories.length || !series.length) {
    return (
      <div className="ax-exec-card text-sm text-slate-400">No chart series returned.</div>
    );
  }

  const primary = series[0];
  const max = Math.max(1, ...primary.data.map((n) => Math.abs(n)));

  return (
    <div className="ax-exec-card space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">{primary.name}</h3>
        <p className="text-xs text-slate-500">Query Engine chartReady</p>
      </div>
      <div className="space-y-2.5">
        {categories.slice(0, 14).map((label, i) => {
          const value = primary.data[i] ?? 0;
          const width = `${Math.min(100, (Math.abs(value) / max) * 100)}%`;
          return (
            <div
              key={`${label}-${i}`}
              className="grid grid-cols-[minmax(0,1fr)_72px] items-center gap-3"
            >
              <div>
                <div className="mb-1 truncate text-xs text-slate-400">{label}</div>
                <div className="ax-ins-bar-track">
                  <div className="ax-ins-bar-fill" style={{ width }} />
                </div>
              </div>
              <span className="text-right text-xs tabular-nums text-slate-200">
                {new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(
                  value
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
