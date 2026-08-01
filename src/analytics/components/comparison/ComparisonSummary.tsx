/**
 * Comparison KPI / summary strip — displays engine KPIs only (Sprint A7).
 */

import type { ComparisonResult } from "../../models/comparison/ComparisonResult";

function fmt(value: number, format: string): string {
  if (format === "currency") {
    return new Intl.NumberFormat("en-MU", {
      style: "currency",
      currency: "MUR",
      maximumFractionDigits: 0,
    }).format(value);
  }
  if (format === "percent") {
    return `${value.toFixed(1)}%`;
  }
  return new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(value);
}

type Props = {
  data: ComparisonResult | null;
};

export default function ComparisonSummary({ data }: Props) {
  if (!data) return null;
  const { result } = data;
  const kpis = result.kpis.slice(0, 8);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi) => (
        <div key={kpi.id} className="ax-exec-card ax-exec-kpi">
          <p className="text-xs uppercase tracking-wide text-slate-400">{kpi.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-50">
            {fmt(kpi.value, kpi.format)}
          </p>
          {kpi.previousValue != null ? (
            <p className="mt-1 text-xs text-slate-400">
              Prior{" "}
              <span className="tabular-nums text-slate-300">
                {fmt(kpi.previousValue, kpi.format)}
              </span>
              {kpi.growthPercent != null ? (
                <span
                  className={
                    kpi.growthPercent >= 0 ? " ml-2 text-emerald-400" : " ml-2 text-rose-400"
                  }
                >
                  {kpi.growthPercent >= 0 ? "+" : ""}
                  {kpi.growthPercent.toFixed(1)}%
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
