/**
 * Virtualized preview table — first 100 parsed rows (Sprint A3).
 */

import { memo, useMemo, useRef, useState, useEffect } from "react";
import type { ParsedRow } from "../../models/parser";

const ROW_HEIGHT = 36;
const VIEWPORT_HEIGHT = 420;

type ParserPreviewTableProps = {
  rows: ParsedRow[];
  fields: string[];
};

function ParserPreviewTable({ rows, fields }: ParserPreviewTableProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => setScrollTop(el.scrollTop);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const cols = useMemo(() => {
    if (fields.length) return fields;
    const keys = new Set<string>();
    for (const r of rows.slice(0, 20)) {
      Object.keys(r.values).forEach((k) => keys.add(k));
    }
    return [...keys];
  }, [fields, rows]);

  const total = rows.length;
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + 10;
  const end = Math.min(total, start + visibleCount);
  const slice = rows.slice(start, end);
  const offsetY = start * ROW_HEIGHT;

  if (!rows.length) {
    return (
      <div className="rounded-xl border border-gray-100 bg-white p-5 text-sm text-gray-500 shadow-sm">
        No preview rows.
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">
          Table Preview
        </h3>
        <p className="text-xs text-gray-500">
          Showing {Math.min(100, total)} row{total === 1 ? "" : "s"} (read-only)
        </p>
      </div>
      <div
        ref={scrollerRef}
        className="mt-3 overflow-auto rounded-lg border border-gray-100"
        style={{ height: VIEWPORT_HEIGHT }}
      >
        <div style={{ height: total * ROW_HEIGHT, position: "relative" }}>
          <table className="min-w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-2 py-2 font-medium">#</th>
                {cols.map((c) => (
                  <th key={c} className="px-2 py-2 font-medium whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              style={{
                transform: `translateY(${offsetY}px)`,
              }}
            >
              {slice.map((row) => (
                <tr
                  key={row.rowIndex}
                  className="border-b border-gray-50 hover:bg-blue-50/40"
                  style={{ height: ROW_HEIGHT }}
                >
                  <td className="px-2 py-1 tabular-nums text-gray-400">
                    {row.excelRowNumber}
                  </td>
                  {cols.map((c) => (
                    <td
                      key={c}
                      className="px-2 py-1 whitespace-nowrap text-gray-800"
                    >
                      {formatCell(row.values[c])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function formatCell(v: string | number | null | undefined): string {
  if (v == null || v === "") return "—";
  return String(v);
}

export default memo(ParserPreviewTable);
