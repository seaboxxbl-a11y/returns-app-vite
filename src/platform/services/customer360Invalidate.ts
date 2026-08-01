/**
 * Customer 360 invalidate signal (Sprint B1).
 * Allows publishers to mark aggregates stale without rewriting C360 UI.
 */

const DIRTY = new Set<string>();
const listeners = new Set<(customerId: string | "*") => void>();

export function invalidateCustomer360(customerId?: string | null): void {
  const key = customerId?.trim() || "*";
  DIRTY.add(key);
  listeners.forEach((listener) => {
    try {
      listener(key);
    } catch {
      /* isolate */
    }
  });
}

export function consumeCustomer360Invalidation(customerId: string): boolean {
  const hit = DIRTY.has(customerId) || DIRTY.has("*");
  DIRTY.delete(customerId);
  return hit;
}

export function subscribeCustomer360Invalidation(
  listener: (customerId: string | "*") => void
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
