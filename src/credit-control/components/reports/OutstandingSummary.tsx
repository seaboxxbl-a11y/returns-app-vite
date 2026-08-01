/**
 * Outstanding Summary card (Sprint 12).
 */

import type { OutstandingSummary } from "../../services/reportsService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function OutstandingSummaryCard({
  data,
}: {
  data: OutstandingSummary;
}) {
  const items = [
    { label: "Total Outstanding", value: formatMoney(data.totalOutstanding) },
    {
      label: "Outstanding Customers",
      value: String(data.outstandingCustomers),
    },
    {
      label: "Outstanding Invoices",
      value: String(data.outstandingInvoices),
    },
    {
      label: "Average Outstanding per Customer",
      value: formatMoney(data.averageOutstandingPerCustomer),
    },
  ];

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">
        Outstanding Summary
      </h2>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.label} className="rounded-lg bg-gray-50 p-3">
            <dt className="text-xs uppercase tracking-wide text-gray-500">
              {it.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold tabular-nums text-gray-900">
              {it.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
