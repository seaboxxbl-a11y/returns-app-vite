import type { DeliveryV3 } from "../types/deliveryV3";
import { isV3ClientSigned } from "../utils/deliveryDisplay";

type Props = {
  deliveries: DeliveryV3[];
};

export default function DeliveriesAnalyticsPanel({ deliveries }: Props) {
  const total = deliveries.length;
  const pending = deliveries.filter((d) => !d.opsSignedAt).length;
  const inProgress = deliveries.filter(
    (d) => d.opsSignedAt && !isV3ClientSigned(d)
  ).length;
  const delivered = deliveries.filter((d) => isV3ClientSigned(d)).length;

  const stats = [
    { label: "Total", value: total },
    { label: "Pending prep", value: pending },
    { label: "In progress", value: inProgress },
    { label: "Delivered", value: delivered },
  ];

  return (
    <div className="dlv-panel-card">
      <h2 className="text-base font-semibold text-slate-100 mb-4">
        Delivery Analytics
      </h2>
      <div className="dlv-analytics-grid">
        {stats.map((s) => (
          <div key={s.label} className="dlv-stat">
            <p className="dlv-stat-value">{s.value}</p>
            <p className="dlv-stat-label">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Counts from current loaded deliveries — no additional queries.
      </p>
    </div>
  );
}
