/**
 * Dedouanement `bills[]` rows: target updates by stable `billEntryId` (preferred)
 * or legacy bill number when no ids exist — never rely on bill number alone when ids are present.
 */

function isLikelyUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id.trim()
  );
}

/** Targets from a grouped bill card (all row ids that share this logical bill group). */
export function resolveDedouanementBillUpdateTargets(bill: {
  bill?: unknown;
  billEntryIds?: unknown;
}): string[] {
  const ids = Array.isArray(bill.billEntryIds)
    ? bill.billEntryIds.filter(
        (x): x is string => typeof x === "string" && x.trim().length > 0
      )
    : [];
  if (ids.length > 0) return ids;
  const b = String(bill.bill ?? "").trim();
  return b ? [b] : [];
}

export function dedouanementBillRowMatchesTargets(
  row: { bill?: unknown; billEntryId?: unknown },
  targets: string[]
): boolean {
  if (!targets.length) return false;
  const rowId =
    typeof row.billEntryId === "string" && row.billEntryId.trim()
      ? row.billEntryId.trim()
      : "";
  const uuidTargets = targets.filter(isLikelyUuid);
  if (uuidTargets.length > 0) {
    return rowId !== "" && uuidTargets.includes(rowId);
  }
  const bill = String(row.bill ?? "").trim();
  return targets.some((t) => t === bill);
}
