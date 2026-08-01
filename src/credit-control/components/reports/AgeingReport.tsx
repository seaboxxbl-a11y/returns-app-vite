/**
 * Ageing Distribution report (Sprint 12).
 */

import type { AgeBucket } from "../../services/reportsService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AgeingReport({ data }: { data: AgeBucket[] }) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">
        Ageing Distribution
      </h2>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 font-medium text-gray-600">Bucket</th>
              <th className="px-3 py-2 font-medium text-gray-600">Amount</th>
              <th className="px-3 py-2 font-medium text-gray-600">
                Invoice Count
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {data.map((row) => (
              <tr key={row.key}>
                <td className="px-3 py-2 text-gray-800">{row.key}</td>
                <td className="px-3 py-2 tabular-nums text-gray-900">
                  {formatMoney(row.amount)}
                </td>
                <td className="px-3 py-2 tabular-nums text-gray-700">
                  {row.invoiceCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
