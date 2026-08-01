/**
 * Workbench summary panel (Sprint 9) — read-only.
 */

import type { WorkbenchSummaryStats } from "../../services/workbenchService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type WorkbenchSummaryProps = {
  summary: WorkbenchSummaryStats;
};

export default function WorkbenchSummary({ summary }: WorkbenchSummaryProps) {
  const items: Array<{ label: string; value: string }> = [
    { label: "Invoices displayed", value: String(summary.invoicesDisplayed) },
    {
      label: "Outstanding amount",
      value: formatMoney(summary.outstandingAmount),
    },
    {
      label: "Average days overdue",
      value: summary.averageDaysOverdue.toFixed(1),
    },
    {
      label: "Oldest invoice",
      value: formatDate(summary.oldestInvoiceDate),
    },
    {
      label: "Customers displayed",
      value: String(summary.customersDisplayed),
    },
    {
      label: "Pending customers",
      value: String(summary.pendingCustomers),
    },
  ];

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">Summary</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((it) => (
          <div key={it.label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
              {it.label}
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-gray-900">
              {it.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
