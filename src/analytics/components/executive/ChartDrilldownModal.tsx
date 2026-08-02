/**
 * Chart drill-down table — search / sort / filter / export / print.
 */

import { useMemo, useState } from "react";
import type { AnalyticsFactRow } from "../../services/query/queryTypes";
import {
  formatInteger,
  formatQuantity,
  formatRs,
} from "../../utils/formatAnalytics";

type SortKey =
  | "invoiceNumber"
  | "customerName"
  | "date"
  | "salesperson"
  | "quantity"
  | "amount"
  | "margin"
  | "supplierName"
  | "collection";

type Props = {
  title: string;
  metricLabel: string;
  rows: AnalyticsFactRow[];
  onClose: () => void;
};

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ChartDrilldownModal({
  title,
  metricLabel,
  rows,
  onClose,
}: Props) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("amount");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = rows;
    if (q) {
      list = rows.filter((r) =>
        [
          r.invoiceNumber,
          r.customerName,
          r.customerCode,
          r.salesperson,
          r.supplierName,
          r.collection,
          r.productName,
          r.date,
        ]
          .map((x) => (x || "").toLowerCase())
          .some((s) => s.includes(q))
      );
    }
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * dir;
      }
      return String(av ?? "").localeCompare(String(bv ?? "")) * dir;
    });
  }, [rows, search, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const exportCsv = () => {
    const header = [
      "Invoice",
      "Customer",
      "Date",
      "Salesperson",
      "Quantity",
      "Revenue",
      "Margin",
      "Supplier",
      "Collection",
    ].join(",");
    const body = filtered
      .map((r) =>
        [
          r.invoiceNumber,
          r.customerName,
          r.date,
          r.salesperson,
          r.quantity,
          r.rawAmount,
          r.rawMargin,
          r.supplierName,
          r.collection,
        ]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    downloadText(
      `${title.replace(/\s+/g, "_")}.csv`,
      `${header}\n${body}`,
      "text/csv;charset=utf-8"
    );
  };

  const exportExcelish = () => {
    // Tab-separated for Excel paste / .xls open.
    const header = [
      "Invoice",
      "Customer",
      "Date",
      "Salesperson",
      "Quantity",
      "Revenue",
      "Margin",
      "Supplier",
      "Collection",
    ].join("\t");
    const body = filtered
      .map((r) =>
        [
          r.invoiceNumber,
          r.customerName,
          r.date,
          r.salesperson,
          r.quantity,
          r.rawAmount,
          r.rawMargin,
          r.supplierName,
          r.collection,
        ].join("\t")
      )
      .join("\n");
    downloadText(
      `${title.replace(/\s+/g, "_")}.xls`,
      `${header}\n${body}`,
      "application/vnd.ms-excel"
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-lg border border-slate-700 bg-slate-950 shadow-xl">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-3">
          <div className="mr-auto">
            <h2 className="text-sm font-semibold text-slate-50">{title}</h2>
            <p className="text-xs text-slate-400">
              {formatInteger(filtered.length)} lines · metric {metricLabel}
            </p>
          </div>
          <input
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300"
            onClick={exportCsv}
          >
            CSV
          </button>
          <button
            type="button"
            className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300"
            onClick={exportExcelish}
          >
            Excel
          </button>
          <button
            type="button"
            className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-300"
            onClick={() => window.print()}
          >
            Print / PDF
          </button>
          <button
            type="button"
            className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-900"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="overflow-auto">
          <table className="min-w-full text-left text-xs text-slate-200">
            <thead className="sticky top-0 bg-slate-900 text-[11px] uppercase text-slate-400">
              <tr>
                {(
                  [
                    ["invoiceNumber", "Invoice"],
                    ["customerName", "Customer"],
                    ["date", "Date"],
                    ["salesperson", "Salesperson"],
                    ["quantity", "Quantity"],
                    ["amount", "Revenue"],
                    ["margin", "Margin"],
                    ["supplierName", "Supplier"],
                    ["collection", "Collection"],
                  ] as const
                ).map(([key, label]) => (
                  <th key={key} className="cursor-pointer px-3 py-2">
                    <button type="button" onClick={() => toggleSort(key)}>
                      {label}
                      {sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr
                  key={`${r.invoiceNumber}-${r.productCode}-${r.date}-${i}`}
                  className="border-t border-slate-800/80 hover:bg-slate-900/60"
                >
                  <td className="px-3 py-1.5">{r.invoiceNumber || "—"}</td>
                  <td className="px-3 py-1.5">
                    {r.customerName || r.customerCode || "—"}
                  </td>
                  <td className="px-3 py-1.5">{r.date || "—"}</td>
                  <td className="px-3 py-1.5">{r.salesperson || "—"}</td>
                  <td className="px-3 py-1.5 tabular-nums">
                    {formatQuantity(r.quantity)}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums">
                    {formatRs(r.rawAmount)}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums">
                    {formatRs(r.rawMargin)}
                  </td>
                  <td className="px-3 py-1.5">{r.supplierName || "—"}</td>
                  <td className="px-3 py-1.5">{r.collection || "—"}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-3 py-8 text-center text-slate-500"
                  >
                    No lines for this selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
