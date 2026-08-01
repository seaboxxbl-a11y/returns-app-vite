/**
 * Pure delivery metrics from deliveries_v3 docs (Sprint C4).
 */

import { isSameLocalDay, toMillis } from "./dashboardDateUtils";

export type DeliveryDoc = Record<string, unknown> & { id: string };

function isSigned(d: DeliveryDoc): boolean {
  const status = String(d.status ?? "").toLowerCase().trim();
  return status === "signed" || status === "completed" || d.clientSigned === true;
}

export function computeDeliveryMetrics(
  deliveries: DeliveryDoc[],
  now = new Date()
): {
  inProgress: number;
  completedToday: number;
  outstanding: DeliveryDoc[];
} {
  let inProgress = 0;
  let completedToday = 0;
  const outstanding: DeliveryDoc[] = [];

  for (const d of deliveries) {
    if (isSigned(d)) {
      const completedMs =
        toMillis(d.completedAt) ||
        toMillis(d.clientSignedAt) ||
        toMillis(d.opsSignedAt);
      if (isSameLocalDay(completedMs, now)) completedToday += 1;
    } else {
      inProgress += 1;
      outstanding.push(d);
    }
  }

  return { inProgress, completedToday, outstanding };
}
