/**
 * Executive summary table — query tableReady only (Sprint A6).
 */

import { useMemo, useState } from "react";
import type { AnalyticsResult } from "../../services/query/queryTypes";

type Props = {
  result: AnalyticsResult;
};

type SortKey = "group" | "netRevenue" | "margin" | "quantity" | "tickets" | "clients";

export default function ExecutiveSummaryTable({ result }: Props) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("netRevenue");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const rows = useMemo(() => {
    let list = [...result.tableReady.rows];
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        String(r.group ?? r.key ?? "")
          .toLowerCase()
          .includes(q)
      );
    }
    list.sort((a, b) => {
      const av = a[sortKey] ?? a.group ?? "";
      const bv = b[sortKey] ?? b.group ?? "";
      const an = typeof av === "number" ? av : Number(av) || 0;
      const bn = typeof bv === "number" ? bv : Number(bv) || 0;
      if (sortKey === "group") {
        return sortDir === "asc"
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      }
      return sortDir === "asc" ? an - bn : bn - an;
    });
    return list;
  }, [result.tableReady.rows, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "group" ? "asc" : "desc");
    }
  };

  return (
    <section className="ax-exec-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Executive Summary Table
        </h3>
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search…"
            className="ax-exec-input"
          />
          <button
            type="button"
            disabled
            title="Export coming in a later sprint"
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            Export
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wide text-slate-400">
            <tr className="border-b border-slate-700/80">
              {(
                [
                  ["group", "Period"],
                  ["netRevenue", "Net Revenue"],
                  ["margin", "Margin"],
                  ["quantity", "Quantity"],
                  ["tickets", "Tickets"],
                  ["clients", "Customers"],
                ] as [SortKey, string][]
              ).map(([key, label]) => (
                <th key={key} className="px-3 py-2 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort(key)}
                    className="hover:text-slate-200"
                  >
                    {label}
                    {sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r, i) => (
              <tr
                key={`${r.key ?? r.group}-${i}`}
                className="border-b border-slate-800/80 transition hover:bg-slate-800/50"
              >
                <td className="px-3 py-2 text-slate-200">{String(r.group ?? "—")}</td>
                <td className="px-3 py-2 tabular-nums text-slate-300">
                  {fmt(r.netRevenue)}
                </td>
                <td className="px-3 py-2 tabular-nums text-slate-300">
                  {fmt(r.margin)}
                </td>
                <td className="px-3 py-2 tabular-nums text-slate-300">
                  {fmt(r.quantity)}
                </td>
                <td className="px-3 py-2 tabular-nums text-slate-300">
                  {fmt(r.tickets)}
                </td>
                <td className="px-3 py-2 tabular-nums text-slate-300">
                  {fmt(r.clients)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>
          {rows.length} row{rows.length === 1 ? "" : "s"}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            Prev
          </button>
          <span className="px-2 py-1">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

function fmt(v: unknown): string {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
}
