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
import type { CustomerComparisonBundle } from "../../services/customer/customerComparisonTypes";
import { formatRs } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

export default function CustomerComparisonRevenueChart({
  revenueChart: chart,
  chartSeries: series,
}: Pick<CustomerComparisonBundle, "revenueChart" | "chartSeries">) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.chart;

  if (!chart.length || series.length < 2) {
    return <p className="text-sm text-slate-400">{l.empty}</p>;
  }

  return (
    <div className="ax-exec-card ax-cmp2-chart">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tick={{ fill: "#94a3b8", fontSize: 10 }}
            interval="preserveStartEnd"
            minTickGap={20}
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
          {series.map((s) => (
            <Line
              key={s.id}
              type="monotone"
              dataKey={s.id}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
