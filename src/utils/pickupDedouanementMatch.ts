/** Match pickup (driversDeliveries) to customs grouped bills — not by bill number alone. */

export function normalize(str: unknown): string {
  return (str == null ? "" : String(str)).trim().toLowerCase();
}

/**
 * Strip volume, years, pack markers; keep core name words for fuzzy matching.
 * e.g. "STELLENBOSCH CHENIN BLANC X6 (2024) 750ML" → "stellenbosch chenin blanc"
 */
export function normalizeProductName(str: unknown): string {
  let s = (str == null ? "" : String(str)).trim().toLowerCase();
  s = s.replace(/\s+/g, " ");
  s = s.replace(/\b(19|20)\d{2}\b/g, " ");
  s = s.replace(/\bx\d+\b/gi, " ");
  s = s.replace(/\b\d+\s*(ml|cl|ltr|litre|liter)\b/gi, " ");
  s = s.replace(/\b\d+ml\b/gi, " ");
  s = s.replace(/\b\d+l\b/gi, " ");
  s = s.replace(/[()[\]{},.;:'"']/g, " ");
  s = s.replace(/[\-–—]/g, " ");
  s = s.replace(/\b\d+\b/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

/** Effective quantity: qty, items, quantity, or boxes × packSize. */
export function effectiveProductQty(row: unknown): number {
  const r = row as Record<string, unknown>;
  const q = num(r.qty);
  const it = num(r.items);
  const qu = num(r.quantity);
  const boxes = num(r.boxes ?? r.box);
  const packSize = num(r.packSize ?? r.packs ?? r.perBox ?? r.unitsPerBox);
  const fromBoxes =
    boxes > 0 && packSize > 0 ? boxes * packSize : NaN;

  if (q > 0) return q;
  if (it > 0) return it;
  if (qu > 0) return qu;
  if (!Number.isNaN(fromBoxes) && fromBoxes > 0) return fromBoxes;
  if (boxes > 0) return boxes;
  if (packSize > 0) return packSize;
  const fallback = [q, it, qu].find((n) => Number.isFinite(n) && n >= 0);
  return fallback !== undefined ? fallback : 0;
}

/** One core name contains the other (handles extra descriptors on one side). */
export function productNamesCompatible(a: string, b: string): boolean {
  const x = normalizeProductName(a).trim();
  const y = normalizeProductName(b).trim();
  if (!x || !y) return x === y;
  return x.includes(y) || y.includes(x);
}

function quantitiesCompatible(q1: number, q2: number): boolean {
  if (q1 === q2) return true;
  if (q1 <= 0 && q2 <= 0) return true;
  if (q1 <= 0 || q2 <= 0) return true;
  const max = Math.max(q1, q2);
  const diff = Math.abs(q1 - q2);
  if (diff <= 1) return true;
  if (max > 0 && diff / max <= 0.08) return true;
  return false;
}

/** Fallback when names match but counts differ a bit more than tier 1. */
function quantitiesSlightlyCompatible(q1: number, q2: number): boolean {
  if (q1 === q2) return true;
  if (q1 <= 0 && q2 <= 0) return true;
  if (q1 <= 0 || q2 <= 0) return true;
  const max = Math.max(q1, q2);
  const diff = Math.abs(q1 - q2);
  if (diff <= Math.max(5, Math.ceil(max * 0.15))) return true;
  return false;
}

/** Last resort: same product lines, quantity off but still plausible. */
function quantitiesLenientFallback(q1: number, q2: number): boolean {
  if (q1 === q2) return true;
  if (q1 <= 0 && q2 <= 0) return true;
  if (q1 <= 0 || q2 <= 0) return true;
  const max = Math.max(q1, q2);
  const diff = Math.abs(q1 - q2);
  if (max === 0) return true;
  if (diff <= Math.max(12, Math.ceil(max * 0.28))) return true;
  return false;
}

type Line = { raw: unknown; name: string; qty: number };

function toLines(arr: unknown[]): Line[] {
  return arr.map((raw) => {
    const r = raw as Record<string, unknown>;
    const name = String(r?.name ?? r?.product ?? "");
    return {
      raw,
      name,
      qty: effectiveProductQty(raw),
    };
  });
}

/**
 * Perfect matching: each left line pairs with exactly one right line (unique).
 */
function tryPairAll(
  left: Line[],
  right: Line[],
  qtyOk: (a: number, b: number) => boolean
): boolean {
  if (left.length !== right.length) return false;
  if (left.length === 0) return true;

  const n = left.length;
  const match = (i: number, used: Set<number>): boolean => {
    if (i >= n) return true;
    for (let j = 0; j < n; j++) {
      if (used.has(j)) continue;
      const a = left[i];
      const b = right[j];
      if (!productNamesCompatible(a.name, b.name)) continue;
      if (!qtyOk(a.qty, b.qty)) continue;
      used.add(j);
      if (match(i + 1, used)) return true;
      used.delete(j);
    }
    return false;
  };

  return match(0, new Set());
}

export function compareProducts(p1: unknown, p2: unknown): boolean {
  if (!Array.isArray(p1) || !Array.isArray(p2)) return false;
  if (p1.length !== p2.length) return false;

  const left = toLines(p1);
  const right = toLines(p2);

  if (tryPairAll(left, right, quantitiesCompatible)) return true;
  if (tryPairAll(left, right, quantitiesSlightlyCompatible)) return true;
  if (tryPairAll(left, right, quantitiesLenientFallback)) return true;

  return false;
}

function dedouanementKey(row: Record<string, unknown>): string {
  return normalize(row.dedouanementName ?? row.sheetName ?? "");
}

function billKey(row: Record<string, unknown>): string {
  return normalize(row.billNumber ?? row.bill);
}

function billEntryOverlap(
  pickup: Record<string, unknown>,
  customs: Record<string, unknown>
): boolean {
  const p = pickup.sourceBillEntryIds;
  const c = customs.billEntryIds;
  const pArr = Array.isArray(p)
    ? p.filter((x): x is string => typeof x === "string" && x.trim() !== "")
    : [];
  const cArr = Array.isArray(c)
    ? c.filter((x): x is string => typeof x === "string" && x.trim() !== "")
    : [];
  if (pArr.length === 0 || cArr.length === 0) return true;
  return pArr.some((id) => cArr.includes(id));
}

function fullBillMatch(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  return (
    billKey(a) === billKey(b) &&
    dedouanementKey(a) === dedouanementKey(b) &&
    compareProducts(a.products, b.products) &&
    billEntryOverlap(a, b)
  );
}

function billAndProductsMatch(
  a: Record<string, unknown>,
  b: Record<string, unknown>
): boolean {
  return (
    billKey(a) === billKey(b) &&
    compareProducts(a.products, b.products) &&
    billEntryOverlap(a, b)
  );
}

function describeProductDiff(p1: unknown, p2: unknown): {
  pickupLines: { name: string; qty: number; coreName: string }[];
  customsLines: { name: string; qty: number; coreName: string }[];
  note?: string;
} {
  if (!Array.isArray(p1) || !Array.isArray(p2)) {
    return {
      pickupLines: [],
      customsLines: [],
      note: `invalid product arrays (pickup array=${Array.isArray(
        p1
      )}, customs array=${Array.isArray(p2)})`,
    };
  }
  const mapLine = (raw: unknown) => {
    const r = raw as Record<string, unknown>;
    const name = String(r?.name ?? r?.product ?? "");
    return {
      name,
      qty: effectiveProductQty(raw),
      coreName: normalizeProductName(name),
    };
  };
  const pickupLines = p1.map(mapLine);
  const customsLines = p2.map(mapLine);
  let note: string | undefined;
  if (pickupLines.length !== customsLines.length) {
    note = `line count differs: pickup=${pickupLines.length} customs=${customsLines.length}`;
  }
  return { pickupLines, customsLines, note };
}

function logPickupMatchFailure(
  pickup: Record<string, unknown>,
  shapedPickup: Record<string, unknown>,
  shapedCustoms: Record<string, unknown>
): void {
  const diff = describeProductDiff(
    shapedPickup.products,
    shapedCustoms.products
  );
  console.warn("[pickupDedouanementMatch] match failed (same bill #)", {
    billNumber: billKey(shapedPickup),
    dedouanementName: {
      pickup: dedouanementKey(shapedPickup),
      customs: dedouanementKey(shapedCustoms),
    },
    productsDifferences: diff,
    pickupId: pickup.id ?? null,
  });
}

export function isSameBill(a: unknown, b: unknown): boolean {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  return fullBillMatch(x, y);
}

export function customsGroupedBillShape(bill: Record<string, unknown>) {
  const products = (bill.products ?? []) as Record<string, unknown>[];
  const fromProducts = [
    ...new Set(
      products
        .map((p) => p?.billEntryId)
        .filter((x): x is string => typeof x === "string" && x.trim() !== "")
    ),
  ];
  const top = bill.billEntryIds;
  const billEntryIds =
    Array.isArray(top) && top.length
      ? top.filter((x): x is string => typeof x === "string" && x.trim() !== "")
      : fromProducts;
  return {
    billNumber: bill.bill,
    dedouanementName: bill.sheetName,
    products: bill.products ?? [],
    billEntryIds,
  };
}

export function driverPickupToBillShape(d: Record<string, unknown>) {
  const raw = d.sourceBillEntryIds;
  const sourceBillEntryIds = Array.isArray(raw)
    ? raw.filter((x): x is string => typeof x === "string" && x.trim() !== "")
    : [];
  return {
    billNumber: d.billNumber ?? d.bill,
    dedouanementName: d.dedouanementName ?? "",
    products: d.products ?? [],
    sourceBillEntryIds,
  };
}

export function isPickupMatchedToBill(
  delivery: Record<string, unknown>,
  groupedCustomsBill: Record<string, unknown>
): boolean {
  const pickupShape = driverPickupToBillShape(delivery);
  const customsShape = customsGroupedBillShape(groupedCustomsBill);

  if (fullBillMatch(pickupShape, customsShape)) return true;
  if (billAndProductsMatch(pickupShape, customsShape)) return true;

  if (billKey(pickupShape) === billKey(customsShape)) {
    logPickupMatchFailure(delivery, pickupShape, customsShape);
  }

  return false;
}

export function isPickupDeliveryDone(status: unknown): boolean {
  const s = normalize(status);
  return s === "collected" || s === "partial";
}
