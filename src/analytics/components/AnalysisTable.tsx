/**
 * Shared dimension analysis table — display only (calculation engine results).
 * Phase 5: sticky header/first column, resizable columns, sort, filter, CSV export.
 */

import { useCallback, useMemo, useRef, useState } from "react";
import type { AnalyticsResult } from "../services/query/queryTypes";
import { useAnalyticsDrilldownOptional } from "../context/AnalyticsDrilldownContext";

type Props = {
  result: AnalyticsResult;
  onRowClick?: (key: string, label: string) => void;
  groupLabel?: string;
  drilldownKind?: "customer" | "product" | "collection" | "supplier";
};

type SortKey =
  | "group"
  | "netRevenue"
  | "grossRevenue"
  | "margin"
  | "quantity"
  | "tickets"
  | "clients";

type ColDef = { key: SortKey; label: string; defaultWidth: number };

const COLUMNS: ColDef[] = [
  { key: "group", label: "Name", defaultWidth: 180 },
  { key: "grossRevenue", label: "Revenue HT", defaultWidth: 110 },
  { key: "netRevenue", label: "Net Revenue", defaultWidth: 110 },
  { key: "margin", label: "Margin", defaultWidth: 100 },
  { key: "quantity", label: "Qty", defaultWidth: 80 },
  { key: "tickets", label: "Tickets", defaultWidth: 80 },
  { key: "clients", label: "Customers", defaultWidth: 90 },
];

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AnalysisTable({
  result,
  onRowClick,
  groupLabel = "Name",
  drilldownKind = "customer",
}: Props) {
  const drilldown = useAnalyticsDrilldownOptional();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("netRevenue");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [colWidths, setColWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(COLUMNS.map((c) => [c.key, c.defaultWidth]))
  );
  const resizeRef = useRef<{ key: string; startX: number; startW: number } | null>(
    null
  );
  const pageSize = 15;

  const cols = useMemo(
    () =>
      COLUMNS.map((c) =>
        c.key === "group" ? { ...c, label: groupLabel } : c
      ),
    [groupLabel]
  );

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
      if (sortKey === "group") {
        const av = String(a.group ?? "");
        const bv = String(b.group ?? "");
        return sortDir === "asc"
          ? av.localeCompare(bv)
          : bv.localeCompare(av);
      }
      const an = Number(a[sortKey] ?? 0) || 0;
      const bn = Number(b[sortKey] ?? 0) || 0;
      return sortDir === "asc" ? an - bn : bn - an;
    });
    return list;
  }, [result.tableReady.rows, search, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggle = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "group" ? "asc" : "desc");
    }
  };

  const handleRowClick = useCallback(
    (key: string, label: string, row: (typeof rows)[0]) => {
      if (onRowClick) {
        onRowClick(key, label);
        return;
      }
      if (drilldown) {
        drilldown.openDrilldown({
          kind: drilldownKind,
          title: label,
          key,
          label,
          summaryLines: [
            { label: "Net Revenue", value: fmt(row.netRevenue) },
            { label: "Margin", value: fmt(row.margin) },
            { label: "Quantity", value: fmt(row.quantity) },
          ],
        });
      }
    },
    [onRowClick, drilldown, drilldownKind]
  );

  const exportCsv = () => {
    const header = cols.map((c) => c.label).join(",");
    const body = rows
      .map((r) =>
        cols
          .map((c) => {
            const v =
              c.key === "group"
                ? String(r.group ?? r.key ?? "")
                : fmt(r[c.key]);
            return `"${String(v).replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\n");
    downloadCsv("analysis_table.csv", `${header}\n${body}`);
  };

  const onResizeStart = (key: string, e: React.MouseEvent) => {
    e.preventDefault();
    resizeRef.current = {
      key,
      startX: e.clientX,
      startW: colWidths[key] ?? 100,
    };
    const onMove = (ev: MouseEvent) => {
      if (!resizeRef.current) return;
      const delta = ev.clientX - resizeRef.current.startX;
      setColWidths((w) => ({
        ...w,
        [resizeRef.current!.key]: Math.max(
          60,
          resizeRef.current!.startW + delta
        ),
      }));
    };
    const onUp = () => {
      resizeRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const clickable = Boolean(onRowClick || drilldown);

  return (
    <section className="ax-exec-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-200">Analysis table</h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search…"
            className="ax-exec-input"
            aria-label="Search table"
          />
          <button
            type="button"
            className="ax-exec-btn-ghost text-xs"
            onClick={exportCsv}
          >
            Export CSV
          </button>
        </div>
      </div>
      <div className="ax-data-table-wrap">
        <table className="ax-data-table">
          <thead>
            <tr>
              {cols.map((col, i) => (
                <th
                  key={col.key}
                  className={i === 0 ? "ax-sticky-col" : ""}
                  style={{ width: colWidths[col.key], minWidth: colWidths[col.key] }}
                >
                  <button
                    type="button"
                    onClick={() => toggle(col.key)}
                    className="hover:text-slate-200"
                  >
                    {col.label}
                    {sortKey === col.key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <span
                    className="ax-col-resizer"
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(e) => onResizeStart(col.key, e)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r, i) => {
              const label = String(r.group ?? "—");
              const key = String(r.key ?? label);
              return (
                <tr
                  key={`${key}-${i}`}
                  className={clickable ? "ax-row-clickable" : ""}
                  onClick={() => handleRowClick(key, label, r)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleRowClick(key, label, r);
                    }
                  }}
                  tabIndex={clickable ? 0 : undefined}
                  role={clickable ? "button" : undefined}
                >
                  <td className="ax-sticky-col">{label}</td>
                  <td className="tabular-nums">{fmt(r.grossRevenue)}</td>
                  <td className="tabular-nums">{fmt(r.netRevenue)}</td>
                  <td className="tabular-nums">{fmt(r.margin)}</td>
                  <td className="tabular-nums">{fmt(r.quantity)}</td>
                  <td className="tabular-nums">{fmt(r.tickets)}</td>
                  <td className="tabular-nums">{fmt(r.clients)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>
          {rows.length} row{rows.length === 1 ? "" : "s"} · filtered facts{" "}
          {result.summary.filteredRowCount.toLocaleString()}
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
