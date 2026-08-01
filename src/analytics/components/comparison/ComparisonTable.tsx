/**
 * Comparison table — displays tableReady from Query Engine (Sprint A7).
 */

import type { ComparisonResult } from "../../models/comparison/ComparisonResult";

type Props = {
  data: ComparisonResult | null;
};

export default function ComparisonTable({ data }: Props) {
  if (!data) return null;
  const { columns, rows } = data.result.tableReady;
  if (!columns.length) {
    return (
      <div className="ax-exec-card text-sm text-slate-400">No table rows returned.</div>
    );
  }

  return (
    <div className="ax-exec-card overflow-x-auto">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">Comparison table</h3>
        <p className="text-xs text-slate-500">{rows.length} rows · Query Engine</p>
      </div>
      <table className="ax-cmp-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 80).map((row, idx) => (
            <tr key={idx}>
              {columns.map((c) => (
                <td key={c} className="tabular-nums">
                  {row[c] == null ? "—" : String(row[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
