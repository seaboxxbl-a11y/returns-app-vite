/**
 * Reports charts (Sprint 12) — recharts only.
 */

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ReportsDataset } from "../../services/reportsService";

const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#6b7280", "#d97706", "#7c3aed", "#0891b2"];

export default function ReportsCharts({ data }: { data: ReportsDataset }) {
  return (
    <section className="cc-card cc-card-static print:break-inside-avoid">
      <h2 className="text-base font-semibold text-gray-900">Charts</h2>
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 min-h-[16rem]">
          <p className="mb-2 text-sm font-medium text-gray-700">
            Outstanding by Age Bucket
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={data.chartOutstandingByAge}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#4b5563" }} />
              <YAxis tick={{ fontSize: 11, fill: "#4b5563" }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="amount" fill="#2563eb" name="Amount" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="h-72 min-h-[16rem]">
          <p className="mb-2 text-sm font-medium text-gray-700">
            Promise Status
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <PieChart>
              <Pie
                data={data.chartPromiseStatus}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label
              >
                {data.chartPromiseStatus.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="h-72 min-h-[16rem]">
          <p className="mb-2 text-sm font-medium text-gray-700">
            Collection Activity
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={data.chartActivity}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#4b5563" }} />
              <YAxis tick={{ fontSize: 11, fill: "#4b5563" }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#d97706" name="Count" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="h-72 min-h-[16rem]">
          <p className="mb-2 text-sm font-medium text-gray-700">
            Outstanding by Top Customers
          </p>
          <ResponsiveContainer width="100%" height="90%">
            <BarChart data={data.chartTopCustomers} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" tick={{ fontSize: 11, fill: "#4b5563" }} />
              <YAxis
                type="category"
                dataKey="name"
                width={110}
                tick={{ fontSize: 10, fill: "#4b5563" }}
              />
              <Tooltip />
              <Legend />
              <Bar dataKey="amount" fill="#16a34a" name="Amount" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
