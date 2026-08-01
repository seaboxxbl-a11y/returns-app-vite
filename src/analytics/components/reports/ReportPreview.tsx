import type { ReportResult } from "../../models/reports/ReportResult";
import ReportFooter from "./ReportFooter";
import ReportHeader from "./ReportHeader";
import ReportPagination from "./ReportPagination";

function fmt(value: number, format: string): string {
  if (format === "currency") {
    return new Intl.NumberFormat("en-MU", {
      style: "currency",
      currency: "MUR",
      maximumFractionDigits: 0,
    }).format(value);
  }
  if (format === "percent") return `${value.toFixed(1)}%`;
  return new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(value);
}

type Props = {
  data: ReportResult;
  page: number;
  pageSize: number;
  showHeader: boolean;
  showFooter: boolean;
  showKpis: boolean;
  showTotals: boolean;
  density: "comfortable" | "compact";
  onPageChange: (page: number) => void;
  exportReady?: boolean;
};

export default function ReportPreview({
  data,
  page,
  pageSize,
  showHeader,
  showFooter,
  showKpis,
  showTotals,
  density,
  onPageChange,
  exportReady,
}: Props) {
  const { engineResult, meta, definition } = data;
  const { columns, rows } = engineResult.tableReady;
  const start = (page - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);

  return (
    <div className={`ax-rpt-paper ${density === "compact" ? "is-compact" : ""}`}>
      {showHeader ? (
        <ReportHeader meta={meta} subtitle={definition.layout.subtitle} />
      ) : null}

      {showKpis ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {engineResult.kpis.slice(0, 8).map((kpi) => (
            <div
              key={kpi.id}
              className="rounded-lg border border-slate-700/50 bg-slate-950/40 px-3 py-2"
            >
              <p className="text-[11px] uppercase tracking-wide text-slate-500">
                {kpi.label}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-50">
                {fmt(kpi.value, kpi.format)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="ax-rpt-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, idx) => (
              <tr key={idx}>
                {columns.map((c) => (
                  <td key={c} className="tabular-nums">
                    {row[c] == null ? "—" : String(row[c])}
                  </td>
                ))}
              </tr>
            ))}
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={Math.max(1, columns.length)} className="text-slate-500">
                  No rows for this page.
                </td>
              </tr>
            ) : null}
          </tbody>
          {showTotals ? (
            <tfoot>
              <tr>
                {columns.map((c, i) => (
                  <td key={c} className="tabular-nums">
                    {i === 0
                      ? "Totals"
                      : engineResult.totals[c] != null
                        ? new Intl.NumberFormat("en-MU", {
                            maximumFractionDigits: 0,
                          }).format(engineResult.totals[c])
                        : ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>

      <div className="mt-3">
        <ReportPagination
          page={page}
          pageSize={pageSize}
          totalRows={rows.length}
          onChange={onPageChange}
        />
      </div>

      {showFooter ? (
        <ReportFooter
          durationMs={engineResult.meta.durationMs}
          cacheHit={engineResult.meta.cacheHit}
          creditNotesApplied={engineResult.meta.creditNotesApplied}
          exportReady={exportReady}
        />
      ) : null}
    </div>
  );
}
