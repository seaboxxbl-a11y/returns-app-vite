import type { ReleveCompteMatchRow } from "../../types/releveCompteImport";

type ReleveMatchPreviewTableProps = {
  rows: ReleveCompteMatchRow[];
};

/**
 * Read-only match detail table for Relevé preview (Sprint 3.2).
 */
export default function ReleveMatchPreviewTable({
  rows,
}: ReleveMatchPreviewTableProps) {
  if (rows.length === 0) {
    return (
      <p className="mt-4 text-sm text-gray-500">No invoice rows to display.</p>
    );
  }

  const shown = rows.slice(0, 200);

  return (
    <div className="mt-6 overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-3 py-2 font-medium text-gray-600">Invoice Number</th>
            <th className="px-3 py-2 font-medium text-gray-600">Client Code</th>
            <th className="px-3 py-2 font-medium text-gray-600">Customer Name</th>
            <th className="px-3 py-2 font-medium text-gray-600">Match Status</th>
            <th className="px-3 py-2 font-medium text-gray-600">
              Unmatched Reason
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {shown.map((r) => (
            <tr key={`${r.rowNumber}-${r.invoiceNumber}`}>
              <td className="px-3 py-2 font-medium text-gray-900">
                {r.invoiceNumber || "—"}
              </td>
              <td className="px-3 py-2 text-gray-800">{r.clientCode || "—"}</td>
              <td className="px-3 py-2 text-gray-800">
                {r.customerName || "—"}
              </td>
              <td className="px-3 py-2">
                {r.matchStatus === "matched" ? (
                  <span className="font-medium text-green-700">Matched</span>
                ) : r.matchStatus === "resolved_manually" ? (
                  <span className="inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
                    Resolved Manually
                  </span>
                ) : r.matchStatus === "pending_customer" ? (
                  <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                    Pending Customer
                  </span>
                ) : (
                  <span className="font-medium text-amber-700">Unmatched</span>
                )}
              </td>
              <td className="px-3 py-2 text-gray-600">
                {r.unmatchedReason || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > shown.length && (
        <p className="mt-2 text-xs text-gray-500">
          Showing first {shown.length} of {rows.length} invoices.
        </p>
      )}
    </div>
  );
}
