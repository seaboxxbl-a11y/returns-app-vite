/**
 * Pure returns metrics from returns docs (Sprint C4).
 */

import { isSameLocalDay, toMillis } from "./dashboardDateUtils";

export type ReturnDoc = Record<string, unknown> & { id: string };

function isClosed(status: string): boolean {
  return status.toLowerCase().startsWith("closed");
}

function isFailed(status: string): boolean {
  const s = status.toLowerCase();
  return s.includes("rejected") || s.includes("failed");
}

export function computeReturnsMetrics(
  returns: ReturnDoc[],
  now = new Date()
): {
  pending: number;
  completedToday: number;
  failed: ReturnDoc[];
} {
  let pending = 0;
  let completedToday = 0;
  const failed: ReturnDoc[] = [];

  for (const r of returns) {
    const status = String(r.status ?? "").trim();
    if (!isClosed(status)) {
      pending += 1;
      continue;
    }
    const closedMs =
      toMillis(r.approvedAt) ||
      toMillis(r.rejectedAt) ||
      toMillis(r.decisionAt) ||
      toMillis(r.updatedAt);
    if (isSameLocalDay(closedMs, now) && !isFailed(status)) {
      completedToday += 1;
    }
    if (isFailed(status)) failed.push(r);
  }

  return { pending, completedToday, failed };
}
