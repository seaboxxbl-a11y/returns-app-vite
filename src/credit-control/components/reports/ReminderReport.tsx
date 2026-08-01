/**
 * Reminder summary report (Sprint 12).
 */

import type { ReminderSummary } from "../../services/reportsService";

export default function ReminderReport({ data }: { data: ReminderSummary }) {
  const items = [
    {
      label: "Customers with Reminder Today",
      value: String(data.customersWithReminderToday),
    },
    { label: "Reminder Threshold 5", value: String(data.threshold5) },
    { label: "Reminder Threshold 7", value: String(data.threshold7) },
    { label: "Reminder Threshold 10", value: String(data.threshold10) },
    { label: "Reminder Threshold 15", value: String(data.threshold15) },
    {
      label: "Reminder Threshold Custom",
      value: String(data.thresholdCustom),
    },
  ];

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">Reminder Summary</h2>
      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
