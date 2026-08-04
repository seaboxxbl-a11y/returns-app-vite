/**
 * Mobile dimension cards — replaces tables on phones (display of same aggregates).
 */

import { memo, useMemo, useState } from "react";
import type { AnalyticsResult } from "../../../services/query/queryTypes";
import { formatAnalyticsValue } from "../../../utils/formatAnalytics";

type CardRow = {
  key: string;
  name: string;
  revenue: number;
  margin: number;
  growth: number | null;
  quantity: number;
  tickets: number;
  clients: number;
};

type Props = {
  byCustomer: AnalyticsResult;
  byProduct: AnalyticsResult;
};

function toRows(result: AnalyticsResult): CardRow[] {
  const points = result.series[0]?.points ?? [];
  return points
    .map((p) => ({
      key: p.key,
      name: p.label,
      revenue: p.values.netRevenue ?? p.values.grossRevenue ?? 0,
      margin: p.values.margin ?? 0,
      growth: p.growthPercent?.netRevenue ?? p.growthPercent?.margin ?? null,
      quantity: p.values.quantity ?? 0,
      tickets: p.values.tickets ?? 0,
      clients: p.values.clients ?? 0,
    }))
    .filter((r) => r.name && r.name.toLowerCase() !== "unknown")
    .sort((a, b) => b.revenue - a.revenue);
}

function Growth({ value }: { value: number | null }) {
  if (value == null) return <span className="text-slate-500">—</span>;
  const up = value >= 0;
  return (
    <span className={up ? "text-emerald-400" : "text-rose-400"}>
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)}%
    </span>
  );
}

function CardList({
  title,
  rows,
}: {
  title: string;
  rows: CardRow[];
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(20);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q));
  }, [rows, search]);

  const visible = filtered.slice(0, limit);

  return (
    <section className="ax-exec-card space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
        <span className="text-[11px] text-slate-500">
          {filtered.length} items
        </span>
      </div>
      <input
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setLimit(20);
        }}
        placeholder="Search…"
        className="ax-exec-input min-h-12 w-full"
      />
      <ul className="space-y-2">
        {visible.map((r) => {
          const open = expanded === r.key;
          return (
            <li key={r.key}>
              <button
                type="button"
                className="ax-exec-m-row-card"
                aria-expanded={open}
                onClick={() => setExpanded(open ? null : r.key)}
              >
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-sm font-medium text-slate-100">
                    {r.name}
                  </p>
                  <p className="mt-1 text-xs tabular-nums text-slate-400">
                    Rev {formatAnalyticsValue(r.revenue, "currency")}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs">
                  <p className="tabular-nums text-slate-300">
                    {formatAnalyticsValue(r.margin, "currency")}
                  </p>
                  <p className="mt-1">
                    <Growth value={r.growth} />
                  </p>
                </div>
              </button>
              {open && (
                <div className="ax-exec-m-row-detail">
                  <div>
                    <span>Quantity</span>
                    <strong>
                      {formatAnalyticsValue(r.quantity, "quantity")}
                    </strong>
                  </div>
                  <div>
                    <span>Tickets</span>
                    <strong>
                      {formatAnalyticsValue(r.tickets, "integer")}
                    </strong>
                  </div>
                  <div>
                    <span>Customers</span>
                    <strong>
                      {formatAnalyticsValue(r.clients, "integer")}
                    </strong>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {limit < filtered.length && (
        <button
          type="button"
          className="ax-exec-m-touch-btn-ghost w-full"
          onClick={() => setLimit((n) => n + 20)}
        >
          Show more
        </button>
      )}
    </section>
  );
}

function MobileSummaryCardsInner({ byCustomer, byProduct }: Props) {
  const customers = useMemo(() => toRows(byCustomer), [byCustomer]);
  const products = useMemo(() => toRows(byProduct), [byProduct]);

  return (
    <div className="space-y-4">
      <CardList title="Top Customers" rows={customers} />
      <CardList title="Top Products" rows={products} />
    </div>
  );
}

const MobileSummaryCards = memo(MobileSummaryCardsInner);
export default MobileSummaryCards;
