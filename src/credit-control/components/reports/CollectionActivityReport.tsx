/**
 * Collection activity report (Sprint 12).
 */

import type { ActivitySummary } from "../../services/reportsService";

export default function CollectionActivityReport({
  data,
}: {
  data: ActivitySummary;
}) {
  const items = [
    { label: "Phone Calls", value: data.phoneCalls },
    { label: "Reminder Sent", value: data.reminderSent },
    { label: "Email Sent", value: data.emailSent },
    { label: "Meetings", value: data.meetings },
    { label: "Payment Discussions", value: data.paymentDiscussions },
    { label: "Collection Notes", value: data.collectionNotes },
    { label: "Other", value: data.other },
  ];

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">
        Collection Activity
      </h2>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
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
