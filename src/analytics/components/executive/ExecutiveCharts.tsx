/**
 * Executive charts — consume AnalyticsResult only (Sprint A6).
 */

import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalyticsResult } from "../../services/query/queryTypes";

const COLORS = [
  "#22d3ee",
  "#34d399",
  "#a78bfa",
  "#fbbf24",
  "#fb7185",
  "#60a5fa",
  "#2dd4bf",
  "#c084fc",
];

type Props = {
  overview: AnalyticsResult;
  byCustomer: AnalyticsResult;
  bySupplier: AnalyticsResult;
  byProduct: AnalyticsResult;
  byCollection: AnalyticsResult;
  byCustomerType: AnalyticsResult;
  bySalesperson: AnalyticsResult;
};

function seriesTable(result: AnalyticsResult) {
  return (
    result.series[0]?.points.map((p) => ({
      name: p.label,
      netRevenue: p.values.netRevenue ?? 0,
      margin: p.values.margin ?? 0,
      quantity: p.values.quantity ?? 0,
    })) ?? []
  );
}

export default function ExecutiveCharts({
  overview,
  byCustomer,
  bySupplier,
  byProduct,
  byCollection,
  byCustomerType,
  bySalesperson,
}: Props) {
  const monthly = seriesTable(overview);
  const customers = seriesTable(byCustomer);
  const suppliers = seriesTable(bySupplier);
  const products = seriesTable(byProduct);
  const collections = seriesTable(byCollection);
  const types = seriesTable(byCustomerType);
  const reps = seriesTable(bySalesperson);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard title="Revenue by Month">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="netRevenue" name="Net Revenue" fill="#22d3ee" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Revenue vs Margin">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            <Line type="monotone" dataKey="netRevenue" name="Net Revenue" stroke="#22d3ee" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="margin" name="Margin" stroke="#34d399" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Top Customers">
        <RankBars data={customers} />
      </ChartCard>
      <ChartCard title="Top Suppliers">
        <RankBars data={suppliers} />
      </ChartCard>
      <ChartCard title="Top Products">
        <RankBars data={products} />
      </ChartCard>
      <ChartCard title="Sales by Collection">
        <RankBars data={collections} />
      </ChartCard>

      <ChartCard title="Sales by Customer Type">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={types}
              dataKey="netRevenue"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={90}
              label
            >
              {types.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Salesperson Ranking">
        <RankBars data={reps} />
      </ChartCard>

      <ChartCard title="Margin Distribution" className="lg:col-span-2">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="margin" name="Margin" fill="#a78bfa" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}

function RankBars({
  data,
}: {
  data: { name: string; netRevenue: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ left: 24 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} />
        <YAxis
          type="category"
          dataKey="name"
          width={110}
          tick={{ fill: "#94a3b8", fontSize: 10 }}
        />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey="netRevenue" name="Net Revenue" fill="#60a5fa" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function ChartCard({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ax-exec-card ${className}`}>
      <h3 className="mb-3 text-sm font-semibold text-slate-200">{title}</h3>
      {children}
    </section>
  );
}

const tooltipStyle = {
  background: "#0f172a",
  border: "1px solid #334155",
  borderRadius: 8,
  color: "#e2e8f0",
};
