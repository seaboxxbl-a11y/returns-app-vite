import type { CustomerAnalyticsSummary } from "../models/Customer360Types";
import { formatMoney } from "../utils/format";

type Props = { analytics: CustomerAnalyticsSummary };

export default function AnalyticsSummaryPanel({ analytics }: Props) {
  const max = Math.max(1, ...analytics.monthlyPurchases.map((m) => m.amount));

  return (
    <div className="c360-card space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">Analytics summary</h3>
        {analytics.usingDemoData ? (
          <span className="text-[11px] text-amber-300/90">Demo / Query Engine</span>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <span className="c360-label">Trend</span>
          <p className="text-sm">{analytics.salesTrendLabel}</p>
        </div>
        <div>
          <span className="c360-label">Average order value</span>
          <p className="text-sm tabular-nums">
            {formatMoney(analytics.averageOrderValue)}
          </p>
        </div>
        <div>
          <span className="c360-label">Purchase frequency</span>
          <p className="text-sm">{analytics.purchaseFrequencyLabel}</p>
        </div>
      </div>
      <div>
        <span className="c360-label">Monthly purchases</span>
        <div className="mt-2 space-y-2">
          {analytics.monthlyPurchases.map((m) => (
            <div key={m.month} className="grid grid-cols-[72px_1fr_80px] items-center gap-2">
              <span className="text-xs text-slate-500">{m.month}</span>
              <div className="c360-bar">
                <span style={{ width: `${(m.amount / max) * 100}%` }} />
              </div>
              <span className="text-right text-xs tabular-nums text-slate-300">
                {formatMoney(m.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <span className="c360-label">Top products</span>
        <ul className="mt-1 space-y-1 text-sm text-slate-300">
          {analytics.topProducts.map((p) => (
            <li key={p.name} className="flex justify-between gap-2">
              <span>{p.name}</span>
              <span className="tabular-nums text-slate-400">{formatMoney(p.amount)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
