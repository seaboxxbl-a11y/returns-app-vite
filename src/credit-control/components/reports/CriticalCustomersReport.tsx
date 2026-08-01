/**
 * Critical Customers report (Sprint 12).
 */

import type { CriticalCustomerRow } from "../../services/reportsService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function CriticalCustomersReport({
  data,
}: {
  data: CriticalCustomerRow[];
}) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">
        Critical Customers
      </h2>
      <p className="mt-1 text-xs text-gray-500">
        Top 20 by outstanding amount (descending).
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 font-medium text-gray-600">Customer</th>
              <th className="px-3 py-2 font-medium text-gray-600">Client Code</th>
              <th className="px-3 py-2 font-medium text-gray-600">Outstanding</th>
              <th className="px-3 py-2 font-medium text-gray-600">
                Oldest Invoice
              </th>
              <th className="px-3 py-2 font-medium text-gray-600">
                Invoice Count
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {data.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-6 text-center text-gray-500"
                >
                  No customers in current filter.
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr key={`${row.clientCode}-${row.customerName}`}>
                  <td className="px-3 py-2 text-gray-800">
                    {row.customerName || "—"}
                  </td>
                  <td className="px-3 py-2 text-gray-700">
                    {row.clientCode || "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums font-medium text-gray-900">
                    {formatMoney(row.outstanding)}
                  </td>
                  <td className="px-3 py-2 text-gray-700">
                    {formatDate(row.oldestInvoiceDate)}
                  </td>
                  <td className="px-3 py-2 tabular-nums text-gray-700">
                    {row.invoiceCount}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
