/**
 * Customer Collection Status Engine (Sprint 7) — read-only, live calculation.
 *
 * Never writes to Firestore. Status is never stored.
 * One status per customer; highest priority wins.
 *
 * Priority:
 * 1. Pending Customer
 * 2. Critical
 * 3. Overdue
 * 4. Due Soon
 * 5. Current
 */

export type CollectionStatus =
  | "Pending Customer"
  | "Critical"
  | "Overdue"
  | "Due Soon"
  | "Current";

export type CollectionStatusColor =
  | "dark-grey"
  | "red"
  | "orange"
  | "yellow"
  | "green";

export type CustomerStatusResult = {
  status: CollectionStatus;
  statusColor: CollectionStatusColor;
  /** Oldest overdue aging in days (0 if none). */
  oldestOverdueDays: number;
  /** Count of Outstanding invoices. */
  outstandingInvoices: number;
  /** Sum of Outstanding invoice amounts. */
  totalOutstanding: number;
  /** Earliest future/today due date among Outstanding (ISO date or null). */
  nextDueDate: string | null;
};

/** Sort priority: lower = more severe (for list sorting). */
export const COLLECTION_STATUS_SORT_ORDER: Record<CollectionStatus, number> = {
  "Pending Customer": 0,
  Critical: 1,
  Overdue: 2,
  "Due Soon": 3,
  Current: 4,
};

export const COLLECTION_STATUS_BADGE: Record<
  CollectionStatus,
  { emoji: string; className: string }
> = {
  "Pending Customer": {
    emoji: "⚫",
    className: "bg-gray-200 text-gray-800",
  },
  Critical: {
    emoji: "🔴",
    className: "bg-red-100 text-red-800",
  },
  Overdue: {
    emoji: "🟠",
    className: "bg-orange-100 text-orange-800",
  },
  "Due Soon": {
    emoji: "🟡",
    className: "bg-yellow-100 text-yellow-900",
  },
  Current: {
    emoji: "🟢",
    className: "bg-green-100 text-green-800",
  },
};

export type StatusInvoiceInput = {
  invoiceNumber: string;
  amount: number;
  dueDate: string | number | null;
  status: string;
};

const DUE_SOON_DAYS = 14;
const CRITICAL_DAYS = 90;

function startOfTodayMs(now: Date = new Date()): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function parseDateMs(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function toDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function emptyResult(status: CollectionStatus): CustomerStatusResult {
  const color: CollectionStatusColor =
    status === "Pending Customer"
      ? "dark-grey"
      : status === "Critical"
        ? "red"
        : status === "Overdue"
          ? "orange"
          : status === "Due Soon"
            ? "yellow"
            : "green";
  return {
    status,
    statusColor: color,
    oldestOverdueDays: 0,
    outstandingInvoices: 0,
    totalOutstanding: 0,
    nextDueDate: null,
  };
}

/**
 * Compute collection status for one customer from in-memory inputs.
 * `isPendingCustomer` = exists in cc_pendingCustomers (matched by caller).
 */
export function computeCustomerStatus(
  invoices: StatusInvoiceInput[],
  isPendingCustomer: boolean,
  now: Date = new Date()
): CustomerStatusResult {
  if (isPendingCustomer) {
    const base = emptyResult("Pending Customer");
    // Still surface outstanding metrics for UI when invoices exist
    const outstanding = invoices.filter((i) => i.status === "Outstanding");
    base.outstandingInvoices = outstanding.length;
    base.totalOutstanding = outstanding.reduce((s, i) => s + (i.amount || 0), 0);
    return base;
  }

  const todayMs = startOfTodayMs(now);
  const soonEndMs = todayMs + DUE_SOON_DAYS * 86_400_000;

  const outstanding = invoices.filter((i) => i.status === "Outstanding");
  const outstandingInvoices = outstanding.length;
  const totalOutstanding = outstanding.reduce(
    (s, i) => s + (Number.isFinite(i.amount) ? i.amount : 0),
    0
  );

  let oldestOverdueDays = 0;
  let nextDueMs: number | null = null;
  let hasOverdue = false;

  for (const inv of outstanding) {
    const dueMs = parseDateMs(inv.dueDate);
    if (dueMs == null) continue;

    if (dueMs < todayMs) {
      hasOverdue = true;
      const days = Math.floor((todayMs - dueMs) / 86_400_000);
      if (days > oldestOverdueDays) oldestOverdueDays = days;
    } else {
      // today or future
      if (nextDueMs == null || dueMs < nextDueMs) nextDueMs = dueMs;
    }
  }

  const nextDueDate = nextDueMs != null ? toDateKey(nextDueMs) : null;

  const metrics = {
    oldestOverdueDays,
    outstandingInvoices,
    totalOutstanding,
    nextDueDate,
  };

  if (hasOverdue && oldestOverdueDays >= CRITICAL_DAYS) {
    return { status: "Critical", statusColor: "red", ...metrics };
  }

  if (hasOverdue) {
    return { status: "Overdue", statusColor: "orange", ...metrics };
  }

  // No overdue — Due Soon if earliest due is within [today, today+14]
  if (
    nextDueMs != null &&
    nextDueMs >= todayMs &&
    nextDueMs <= soonEndMs
  ) {
    return { status: "Due Soon", statusColor: "yellow", ...metrics };
  }

  return { status: "Current", statusColor: "green", ...metrics };
}

export type CustomerStatusIndexKey = {
  clientCode: string;
  customerName: string;
};

/**
 * Build a lookup of statuses for many reference customers.
 * Invoices grouped by clientCode; pending matched by exact customer name (trim, case-insensitive).
 */
export function buildCustomerStatusIndex(args: {
  customers: Array<{ clientCode: string; customerName: string }>;
  invoices: StatusInvoiceInput & { clientCode?: string | null }[];
  pendingCustomerNames: string[];
  now?: Date;
}): Map<string, CustomerStatusResult> {
  const now = args.now ?? new Date();
  const pendingNames = new Set(
    args.pendingCustomerNames
      .map((n) => n.trim().toLowerCase())
      .filter(Boolean)
  );

  const invoicesByCode = new Map<string, StatusInvoiceInput[]>();
  for (const inv of args.invoices) {
    const code = (inv.clientCode || "").trim();
    if (!code) continue;
    const list = invoicesByCode.get(code) ?? [];
    list.push(inv);
    invoicesByCode.set(code, list);
  }

  const result = new Map<string, CustomerStatusResult>();
  for (const c of args.customers) {
    const code = (c.clientCode || "").trim();
    const name = (c.customerName || "").trim();
    const key = code || name.toLowerCase();
    if (!key) continue;
    const isPending = name
      ? pendingNames.has(name.toLowerCase())
      : false;
    const invs = code ? invoicesByCode.get(code) ?? [] : [];
    result.set(key, computeCustomerStatus(invs, isPending, now));
  }
  return result;
}

export function statusIndexKey(clientCode: string, customerName: string): string {
  const code = clientCode.trim();
  if (code) return code;
  return customerName.trim().toLowerCase();
}

/** Aggregate counts per status (for dashboard KPIs). */
export function countStatuses(
  statuses: Iterable<CustomerStatusResult>
): Record<CollectionStatus, number> {
  const counts: Record<CollectionStatus, number> = {
    "Pending Customer": 0,
    Critical: 0,
    Overdue: 0,
    "Due Soon": 0,
    Current: 0,
  };
  for (const s of statuses) {
    counts[s.status] += 1;
  }
  return counts;
}
