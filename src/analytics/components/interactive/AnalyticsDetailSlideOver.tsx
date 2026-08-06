/**
 * Animated slide-over detail panel — summary, KPIs, chart, products, collections, timeline.
 */

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DrilldownPayload } from "../../context/AnalyticsDrilldownContext";
import { loadCustomerIntelligence } from "../../services/customer/customerIntelligenceService";
import type { CustomerIntelligenceBundle } from "../../services/customer/customerIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";
import AnalyticsSkeleton from "./AnalyticsSkeleton";
import {
  formatInteger,
  formatRs,
} from "../../utils/formatAnalytics";

type Props = {
  payload: DrilldownPayload;
  onClose: () => void;
};

const tooltipStyle = {
  background: "#0f172a",
  border: "1px solid #334155",
  borderRadius: 8,
  fontSize: 12,
};

export default function AnalyticsDetailSlideOver({ payload, onClose }: Props) {
  const [customerData, setCustomerData] =
    useState<CustomerIntelligenceBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (payload.kind !== "customer" || !payload.label) {
      setCustomerData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadCustomerIntelligence(payload.label, payload.filters ?? { preset: "all" })
      .then((data) => {
        if (!cancelled) setCustomerData(data);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [payload.kind, payload.label, payload.filters]);

  const monthlyChart = useMemo(() => {
    if (!customerData) return [];
    return customerData.purchaseTrend.monthly.map((p) => ({
      name: p.label,
      revenue: p.revenue,
    }));
  }, [customerData]);

  const showChartFacts =
    payload.kind === "chart" &&
    payload.chartFacts &&
    payload.chartFacts.length > 0;

  return (
    <>
      <div
        className="ax-slideover-root"
        role="dialog"
        aria-modal="true"
        aria-label={payload.title}
      >
        <button
          type="button"
          className="ax-slideover-backdrop"
          aria-label="Close detail panel"
          onClick={onClose}
        />
        <aside className="ax-slideover-panel">
          <header className="ax-slideover-header">
            <div className="min-w-0">
              <p className="ax-slideover-eyebrow">{payload.kind.toUpperCase()}</p>
              <h2 className="ax-slideover-title">{payload.title}</h2>
              {payload.subtitle ? (
                <p className="ax-slideover-subtitle">{payload.subtitle}</p>
              ) : null}
            </div>
            <button
              type="button"
              className="ax-exec-btn-ghost shrink-0"
              onClick={onClose}
              aria-label="Close"
            >
              ✕
            </button>
          </header>

          <div className="ax-slideover-body">
            {payload.summaryLines?.length ? (
              <section className="ax-slideover-section">
                <h3 className="ax-slideover-section-title">Summary</h3>
                <dl className="ax-slideover-dl">
                  {payload.summaryLines.map((line) => (
                    <div key={line.label} className="ax-slideover-dl-row">
                      <dt>{line.label}</dt>
                      <dd>{line.value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}

            {(payload.kpi || payload.kpis?.length) && (
              <section className="ax-slideover-section">
                <h3 className="ax-slideover-section-title">KPIs</h3>
                <div className="ax-slideover-kpi-grid">
                  {(payload.kpis ?? (payload.kpi ? [payload.kpi] : [])).map(
                    (k) => (
                      <article key={String(k.id)} className="ax-exec-card ax-slideover-kpi">
                        <p className="text-[10px] uppercase text-slate-400">{k.label}</p>
                        <p className="text-lg font-semibold tabular-nums text-slate-50">
                          {formatAnalyticsValue(
                            k.value,
                            k.format === "percent"
                              ? "percent"
                              : k.format === "integer"
                                ? "integer"
                                : k.format === "currency"
                                  ? "currency"
                                  : "number"
                          )}
                        </p>
                        {k.previousValue != null && (
                          <p className="text-xs text-slate-400 tabular-nums">
                            vs{" "}
                            {formatAnalyticsValue(
                              k.previousValue,
                              k.format === "percent"
                                ? "percent"
                                : k.format === "integer"
                                  ? "integer"
                                  : k.format === "currency"
                                    ? "currency"
                                    : "number"
                            )}
                          </p>
                        )}
                      </article>
                    )
                  )}
                </div>
              </section>
            )}

            {payload.kind === "customer" && (
              <>
                {loading && <AnalyticsSkeleton variant="slideover" />}
                {error && (
                  <p className="text-sm text-rose-400" role="alert">
                    {error}
                  </p>
                )}
                {customerData && !loading && (
                  <>
                    <section className="ax-slideover-section">
                      <h3 className="ax-slideover-section-title">Overview</h3>
                      <dl className="ax-slideover-dl">
                        <div className="ax-slideover-dl-row">
                          <dt>Total revenue</dt>
                          <dd>
                            {formatAnalyticsValue(
                              customerData.overview.totalRevenue,
                              "currency"
                            )}
                          </dd>
                        </div>
                        <div className="ax-slideover-dl-row">
                          <dt>Total margin</dt>
                          <dd>
                            {formatAnalyticsValue(
                              customerData.overview.totalMargin,
                              "currency"
                            )}
                          </dd>
                        </div>
                        <div className="ax-slideover-dl-row">
                          <dt>Last purchase</dt>
                          <dd>{customerData.overview.lastPurchase || "—"}</dd>
                        </div>
                      </dl>
                    </section>

                    {monthlyChart.length > 0 && (
                      <section className="ax-slideover-section">
                        <h3 className="ax-slideover-section-title">Monthly trend</h3>
                        <div className="h-44">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={monthlyChart}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                              <XAxis
                                dataKey="name"
                                tick={{ fill: "#94a3b8", fontSize: 10 }}
                              />
                              <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} />
                              <Tooltip
                                contentStyle={tooltipStyle}
                                formatter={(v) =>
                                  formatAnalyticsValue(Number(v ?? 0), "currency")
                                }
                              />
                              <Bar
                                dataKey="revenue"
                                fill="#22d3ee"
                                radius={[4, 4, 0, 0]}
                                isAnimationActive
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </section>
                    )}

                    {customerData.topProducts.length > 0 && (
                      <section className="ax-slideover-section">
                        <h3 className="ax-slideover-section-title">Top products</h3>
                        <ul className="ax-slideover-list">
                          {customerData.topProducts.slice(0, 8).map((p) => (
                            <li key={p.key}>
                              <span className="truncate">{p.product}</span>
                              <span className="tabular-nums text-slate-300">
                                {formatAnalyticsValue(p.revenue, "currency")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {customerData.collections.length > 0 && (
                      <section className="ax-slideover-section">
                        <h3 className="ax-slideover-section-title">Collections</h3>
                        <ul className="ax-slideover-list">
                          {customerData.collections.slice(0, 8).map((c) => (
                            <li key={c.key}>
                              <span className="truncate">{c.collection}</span>
                              <span className="tabular-nums text-slate-300">
                                {formatAnalyticsValue(c.revenue, "currency")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {customerData.activity.length > 0 && (
                      <section className="ax-slideover-section">
                        <h3 className="ax-slideover-section-title">Timeline</h3>
                        <ul className="ax-slideover-timeline">
                          {customerData.activity.slice(0, 10).map((a, i) => (
                            <li key={`${a.date}-${i}`}>
                              <span className="text-slate-400">{a.date}</span>
                              <span>{a.invoice || "Invoice"}</span>
                              <span className="tabular-nums text-cyan-300">
                                {formatAnalyticsValue(a.revenue, "currency")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </>
                )}
              </>
            )}

            {(payload.kind === "product" ||
              payload.kind === "collection" ||
              payload.kind === "supplier") && (
                <section className="ax-slideover-section">
                  <p className="text-sm text-slate-400">
                    Use filters on the main dashboard to explore{" "}
                    {payload.kind} details, or open the full analysis page.
                  </p>
                </section>
              )}

            {showChartFacts && (
              <section className="ax-slideover-section">
                <h3 className="ax-slideover-section-title">Detail lines</h3>
                <div className="ax-data-table-wrap" style={{ maxHeight: 320 }}>
                  <table className="ax-data-table">
                    <thead>
                      <tr>
                        <th className="ax-sticky-col">Invoice</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.chartFacts!.slice(0, 50).map((r, i) => (
                        <tr key={`${r.invoiceNumber}-${i}`}>
                          <td className="ax-sticky-col">{r.invoiceNumber || "—"}</td>
                          <td>{r.customerName || "—"}</td>
                          <td>{r.date || "—"}</td>
                          <td className="tabular-nums">{formatRs(r.rawAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {formatInteger(payload.chartFacts!.length)} lines · showing first 50
                </p>
              </section>
            )}
          </div>

          <footer className="ax-slideover-footer">
            <h3 className="sr-only">Quick actions</h3>
            {payload.kind === "customer" && payload.key && (
              <Link
                to={`/analytics/customers/${encodeURIComponent(payload.key)}?name=${encodeURIComponent(payload.label ?? payload.title)}`}
                className="ax-exec-btn flex-1 text-center"
              >
                Open full profile
              </Link>
            )}
            {payload.kind === "product" && payload.label && (
              <Link
                to="/analytics/products"
                className="ax-exec-btn flex-1 text-center"
                state={{ productFilter: payload.label }}
              >
                View in Products
              </Link>
            )}
            <button
              type="button"
              className="ax-exec-btn-ghost flex-1"
              onClick={onClose}
            >
              Close
            </button>
          </footer>
        </aside>
      </div>
    </>
  );
}
