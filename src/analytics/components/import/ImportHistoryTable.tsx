/**
 * Import history table (Sprint A4) — ax_importHistory.
 */

import { memo } from "react";
import type { ImportHistoryRecord } from "../../models/import/ImportResult";
import { ANALYTICS_IMPORT_SOURCE_LABELS } from "../../models/import";

type ImportHistoryTableProps = {
  entries: ImportHistoryRecord[];
  loading?: boolean;
};

function ImportHistoryTable({ entries, loading }: ImportHistoryTableProps) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">Import History</h3>
      {loading && (
        <p className="mt-3 text-sm text-gray-500">Loading history…</p>
      )}
      {!loading && entries.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">No import history yet.</p>
      )}
      {!loading && entries.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">User</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Mode</th>
                <th className="px-3 py-2 font-medium">File</th>
                <th className="px-3 py-2 font-medium">Read</th>
                <th className="px-3 py-2 font-medium">Imported</th>
                <th className="px-3 py-2 font-medium">Updated</th>
                <th className="px-3 py-2 font-medium">Skipped</th>
                <th className="px-3 py-2 font-medium">Duplicates</th>
                <th className="px-3 py-2 font-medium">Duration</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {entries.map((e) => (
                <tr key={e.id} className="hover:bg-blue-50/40">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {e.date?.slice(0, 19).replace("T", " ") || "—"}
                  </td>
                  <td className="px-3 py-2">{e.user}</td>
                  <td className="px-3 py-2">
                    {ANALYTICS_IMPORT_SOURCE_LABELS[e.importType]}
                  </td>
                  <td className="px-3 py-2 capitalize">{e.mode}</td>
                  <td
                    className="px-3 py-2 max-w-[12rem] truncate"
                    title={e.fileName}
                  >
                    {e.fileName}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{e.rowsRead}</td>
                  <td className="px-3 py-2 tabular-nums">{e.rowsImported}</td>
                  <td className="px-3 py-2 tabular-nums">{e.rowsUpdated}</td>
                  <td className="px-3 py-2 tabular-nums">{e.rowsSkipped}</td>
                  <td className="px-3 py-2 tabular-nums">{e.duplicates}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {(e.durationMs / 1000).toFixed(1)}s
                  </td>
                  <td className="px-3 py-2 capitalize">{e.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default memo(ImportHistoryTable);
