/**
 * Rich hover tooltip — trend, previous value, difference, percentage.
 */

import type { ReactNode } from "react";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

type Props = {
  label: string;
  value: number;
  format?: "currency" | "percent" | "integer" | "number" | "quantity";
  previousValue?: number | null;
  growthPercent?: number | null;
  trendLabel?: string;
  children: ReactNode;
  className?: string;
};

export default function AnalyticsRichTooltip({
  label,
  value,
  format = "currency",
  previousValue,
  growthPercent,
  trendLabel,
  children,
  className = "",
}: Props) {
  const hasPrev =
    previousValue != null && Number.isFinite(previousValue);
  const diff = hasPrev ? value - (previousValue as number) : null;
  const pct =
    growthPercent ??
    (hasPrev && previousValue !== 0
      ? ((value - (previousValue as number)) / Math.abs(previousValue as number)) *
        100
      : null);

  const up = pct != null && pct >= 0;
  const down = pct != null && pct < 0;

  return (
    <span className={`ax-rich-tooltip-wrap ${className}`.trim()}>
      {children}
      <span className="ax-rich-tooltip" role="tooltip">
        <span className="ax-rich-tooltip-title">{label}</span>
        <span className="ax-rich-tooltip-value">
          {formatAnalyticsValue(value, format)}
        </span>
        {hasPrev && (
          <>
            <span className="ax-rich-tooltip-row">
              <span>Previous</span>
              <span className="tabular-nums">
                {formatAnalyticsValue(previousValue as number, format)}
              </span>
            </span>
            {diff != null && (
              <span className="ax-rich-tooltip-row">
                <span>Difference</span>
                <span
                  className={`tabular-nums ${
                    up ? "text-emerald-400" : down ? "text-rose-400" : ""
                  }`}
                >
                  {diff >= 0 ? "+" : ""}
                  {formatAnalyticsValue(diff, format)}
                </span>
              </span>
            )}
          </>
        )}
        {pct != null && (
          <span className="ax-rich-tooltip-row">
            <span>{trendLabel ?? "Change"}</span>
            <span
              className={`tabular-nums font-semibold ${
                up ? "text-emerald-400" : down ? "text-rose-400" : "text-slate-400"
              }`}
            >
              {up ? "▲" : down ? "▼" : "→"} {Math.abs(pct).toFixed(1)}%
            </span>
          </span>
        )}
      </span>
    </span>
  );
}
