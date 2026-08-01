/**
 * Comparison chart — renders chartReady from Query Engine (Sprint A7).
 */

import type { ComparisonResult } from "../../models/comparison/ComparisonResult";

type Props = {
  data: ComparisonResult | null;
};

export default function ComparisonChart({ data }: Props) {
  if (!data) return null;
  const { categories, series } = data.result.chartReady;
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
        <p className="text-xs text-slate-500">From Query Engine chartReady</p>
      </div>
      <div className="space-y-2.5">
        {categories.slice(0, 16).map((label, i) => {
          const value = primary.data[i] ?? 0;
          const width = `${Math.min(100, (Math.abs(value) / max) * 100)}%`;
          return (
            <div key={`${label}-${i}`} className="grid grid-cols-[minmax(0,1fr)_72px] items-center gap-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-400">
                  <span className="truncate">{label}</span>
                </div>
                <div className="ax-cmp-bar-track">
                  <div className="ax-cmp-bar-fill" style={{ width }} />
                </div>
              </div>
              <span className="text-right text-xs tabular-nums text-slate-200">
                {new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(value)}
              </span>
            </div>
          );
        })}
      </div>
      {series.length > 1 ? (
        <p className="text-xs text-slate-500">
          +{series.length - 1} additional series available in table view
        </p>
      ) : null}
    </div>
  );
}
