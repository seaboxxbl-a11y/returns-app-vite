import type { InsightsResponse } from "../../models/insights/InsightsResponse";

type Props = {
  response: InsightsResponse;
};

export default function InsightsResultTable({ response }: Props) {
  const { columns, rows } = response.engineResult.tableReady;
  if (!columns.length) {
    return (
      <div className="ax-exec-card text-sm text-slate-400">No table rows returned.</div>
    );
  }

  return (
    <div className="ax-exec-card overflow-x-auto">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">Results</h3>
        <p className="text-xs text-slate-500">
          {rows.length} rows · export-compatible with Report Builder
        </p>
      </div>
      <table className="ax-ins-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 60).map((row, idx) => (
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
