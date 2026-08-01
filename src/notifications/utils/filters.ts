import type {
  NotificationDatePreset,
  NotificationFilters,
} from "../models/NotificationTypes";

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x;
}

export function resolveNotificationDateRange(
  preset: NotificationDatePreset | undefined,
  now = new Date()
): { from: string | null; to: string | null } {
  const p = preset ?? "thisMonth";
  if (p === "all") return { from: null, to: null };
  if (p === "today") {
    return { from: startOfDay(now).toISOString(), to: endOfDay(now).toISOString() };
  }
  if (p === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { from: startOfDay(y).toISOString(), to: endOfDay(y).toISOString() };
  }
  if (p === "thisWeek") {
    return { from: startOfWeek(now).toISOString(), to: endOfDay(now).toISOString() };
  }
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    to: endOfDay(now).toISOString(),
  };
}

export function formatNotificationTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function matchesNotificationSearch(
  haystack: string,
  query: string | null | undefined
): boolean {
  const q = (query ?? "").trim().toLowerCase();
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  const h = haystack.toLowerCase();
  return tokens.every((t) => h.includes(t));
}

export function applyNotificationFilters(
  items: import("../models/NotificationTypes").AppNotification[],
  filters: NotificationFilters,
  now = new Date()
): import("../models/NotificationTypes").AppNotification[] {
  const range = resolveNotificationDateRange(filters.preset, now);
  return items.filter((n) => {
    if (range.from && n.createdAt < range.from) return false;
    if (range.to && n.createdAt > range.to) return false;
    if (filters.unreadOnly) {
      if (n.status === "unread") {
        // keep
      } else if (
        n.status === "snoozed" &&
        n.snoozedUntil &&
        n.snoozedUntil <= now.toISOString()
      ) {
        // keep expired snooze as unread-ish
      } else {
        return false;
      }
    }
    if (filters.criticalOnly && n.type !== "critical") return false;
    if (filters.source && n.source !== filters.source) return false;
    if (filters.type && n.type !== filters.type) return false;
    if (filters.status && n.status !== filters.status) return false;
    if (filters.customer) {
      const q = filters.customer.trim().toLowerCase();
      if (q) {
        const hay = [
          n.metadata?.customerId,
          n.metadata?.customerName,
          n.metadata?.relatedCustomer,
          n.entityId,
          n.body,
          n.title,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
    }
    if (filters.invoice) {
      const q = filters.invoice.trim().toLowerCase();
      if (q) {
        const hay = [
          n.metadata?.invoiceId,
          n.metadata?.relatedInvoice,
          n.entity === "invoice" ? n.entityId : null,
          n.body,
          n.title,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
    }
    if (
      !matchesNotificationSearch(
        [
          n.title,
          n.body,
          n.source,
          n.type,
          n.entity,
          n.entityId,
          n.id,
          String(n.metadata?.customerId ?? ""),
          String(n.metadata?.customerName ?? ""),
          String(n.metadata?.invoiceId ?? ""),
        ].join(" "),
        filters.searchText
      )
    ) {
      return false;
    }
    // Hide future-snoozed unless explicitly filtering snoozed
    if (
      n.status === "snoozed" &&
      n.snoozedUntil &&
      n.snoozedUntil > now.toISOString() &&
      filters.status !== "snoozed" &&
      !filters.unreadOnly
    ) {
      // still show in default lists so user can manage — keep visible
    }
    return true;
  });
}
