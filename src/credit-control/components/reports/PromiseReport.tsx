/**
 * Promise summary report (Sprint 12).
 */

import type { PromiseSummary } from "../../services/reportsService";

export default function PromiseReport({ data }: { data: PromiseSummary }) {
  const items = [
    { label: "Active Promises", value: String(data.active) },
    { label: "Broken Promises", value: String(data.broken) },
    { label: "Fulfilled Promises", value: String(data.fulfilled) },
    { label: "Cancelled Promises", value: String(data.cancelled) },
    { label: "Success %", value: `${data.successPercent}%` },
  ];

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">
        Broken Promise Summary
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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
