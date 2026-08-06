import { useMemo } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CustomerYearSeries } from "../../services/customer/customerIntelligenceTypes";
import { formatRs } from "../../utils/formatAnalytics";

const COLORS = ["#22d3ee", "#a78bfa", "#fb923c"];

export default function CustomerYearComparisonSection({
  series,
}: {
  series: CustomerYearSeries[];
}) {
  const chartData = useMemo(() => {
    if (!series.length) return [];
    const months = series[0].points.map((p) => p.monthLabel);
    return months.map((monthLabel, idx) => {
      const row: Record<string, string | number> = { month: monthLabel };
      for (const y of series) {
        row[y.label] = y.points[idx]?.revenue ?? 0;
      }
      return row;
    });
  }, [series]);

  if (!series.length) {
    return <p className="text-sm text-slate-400">No year comparison data.</p>;
  }

  return (
    <div className="ax-exec-card ax-cust-chart">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
          <XAxis
            dataKey="month"
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            interval="preserveStartEnd"
          />
          <YAxis
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            tickFormatter={(v) =>
              v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
            }
            width={48}
          />
          <Tooltip
            contentStyle={{
              background: "#0f172a",
              border: "1px solid rgba(148,163,184,0.25)",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(value) =>
              formatRs(typeof value === "number" ? value : 0)
            }
          />
          <Legend wrapperStyle={{ fontSize: 11, color: "#cbd5e1" }} />
          {series.map((y, i) => (
            <Line
              key={y.year}
              type="monotone"
              dataKey={y.label}
              name={y.label}
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
