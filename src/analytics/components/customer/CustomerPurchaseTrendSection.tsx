import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CustomerTrendPoint } from "../../services/customer/customerIntelligenceTypes";
import { formatRs } from "../../utils/formatAnalytics";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

type Granularity = "monthly" | "weekly" | "yearly";

type Props = {
  monthly: CustomerTrendPoint[];
  weekly: CustomerTrendPoint[];
  yearly: CustomerTrendPoint[];
};

export default function CustomerPurchaseTrendSection({
  monthly,
  weekly,
  yearly,
}: Props) {
  const analyticsLabels = useAnalyticsLabels();
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const l = analyticsLabels.customerDetail.trend;

  const data = useMemo(() => {
    const source =
      granularity === "weekly"
        ? weekly
        : granularity === "yearly"
          ? yearly
          : monthly;
    return source.map((p) => ({
      label: p.label,
      revenue: p.revenue,
      margin: p.margin,
    }));
  }, [granularity, monthly, weekly, yearly]);

  return (
    <div className="space-y-3">
      <div className="ax-cust-segment" role="tablist" aria-label={l.granularity}>
        {(["monthly", "weekly", "yearly"] as const).map((g) => (
          <button
            key={g}
            type="button"
            role="tab"
            aria-selected={granularity === g}
            className={`ax-cust-segment-btn${
              granularity === g ? " ax-cust-segment-btn--active" : ""
            }`}
            onClick={() => setGranularity(g)}
          >
            {l[g]}
          </button>
        ))}
      </div>

      <div className="ax-exec-card ax-cust-chart">
        {data.length === 0 ? (
          <p className="p-4 text-sm text-slate-400">{l.empty}</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                interval="preserveStartEnd"
                minTickGap={24}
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
                formatter={(value) => [
                  formatRs(typeof value === "number" ? value : 0),
                  l.revenue,
                ]}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#22d3ee"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
