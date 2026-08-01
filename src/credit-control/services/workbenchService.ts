/**
 * Accountant Workbench (Sprint 9) — read-only aggregation.
 *
 * Loads: cc_referenceCustomers, cc_invoices, cc_pendingCustomers,
 *        cc_customerReminderSettings, cc_importHistory.
 * Writes: NONE.
 *
 * Consumes Customer Status Engine + Reminder Engine compute helpers only.
 * Does not modify those engines or any accounting logic.
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { CustomerReminderSettings } from "../types/reminders";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { CollectionStatus } from "./customerStatusService";
import {
  buildCustomerStatusIndex,
  statusIndexKey,
} from "./customerStatusService";
import {
  computeReminders,
  getDefaultReminderSettings,
  loadAllReminderSettings,
  type ReminderEngineCustomer,
  type ReminderEngineInvoice,
} from "./reminderService";
import {
  buildLastActivityByClientCode,
  listAllActivitiesLite,
} from "./collectionActivityService";
import {
  customerCodesForPromiseFilter,
  listAllPromises,
} from "./paymentPromiseService";

const DAY_MS = 86_400_000;

export type WorkbenchPriorityLabel =
  | "Pending Customer"
  | "Reminder Today"
  | "Promise Today"
  | "Broken Promise"
  | "Critical (90+)"
  | "Overdue"
  | "Due Today"
  | "Due Soon"
  | "Current";

/** Workbench display priority (1 = highest). */
export type WorkbenchPriorityRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type WorkbenchRow = {
  priority: WorkbenchPriorityLabel;
  priorityRank: WorkbenchPriorityRank;
  clientCode: string;
  customerName: string;
  /** Firestore / route id for Customer Profile. */
  customerDocId: string;
  invoiceNumber: string;
  documentType: string;
  invoiceDate: string;
  dueDate: string;
  daysOutstanding: number;
  daysUntilDue: number;
  daysOverdue: number;
  reminderDate: string | null;
  amount: number;
  collectionStatus: CollectionStatus;
  salesperson: string;
  invoiceStatus: string;
  /** Sprint 10 — read-only from cc_collectionActivities. */
  lastActivity: string | null;
  lastContactDate: string | null;
  reminderDueToday: boolean;
  dueToday: boolean;
  isOverdue: boolean;
  isCritical: boolean;
  isPendingCustomer: boolean;
  /** Sprint 11 — promise flags (customer-level). */
  promiseToday: boolean;
  promiseTomorrow: boolean;
  brokenPromise: boolean;
  upcomingPromise: boolean;
  activePromise: boolean;
};

export type WorkbenchKpis = {
  reminderDueToday: number;
  dueToday: number;
  overdue: number;
  critical: number;
  pendingCustomers: number;
  totalOutstanding: number;
};

export type WorkbenchSummaryStats = {
  invoicesDisplayed: number;
  outstandingAmount: number;
  averageDaysOverdue: number;
  oldestInvoiceDate: string | null;
  customersDisplayed: number;
  pendingCustomers: number;
};

export type WorkbenchQuickFilter =
  | ""
  | "reminderDueToday"
  | "dueToday"
  | "overdue"
  | "critical"
  | "pendingCustomer"
  | "promiseToday"
  | "promiseTomorrow"
  | "brokenPromises"
  | "upcomingPromises"
  | "activePromises";

export type WorkbenchFiltersState = {
  globalSearch: string;
  clientCode: string;
  customerName: string;
  invoiceNumber: string;
  salesperson: string;
  collectionStatus: "" | CollectionStatus;
  quickFilter: WorkbenchQuickFilter;
  amountMin: string;
  amountMax: string;
  dueDateFrom: string;
  dueDateTo: string;
  documentType: string;
  /** Default true — Settled hidden. */
  outstandingOnly: boolean;
};

export type WorkbenchSortKey =
  | "priority"
  | "reminderDate"
  | "dueDate"
  | "daysOutstanding"
  | "amount"
  | "customer"
  | "invoice";

export type WorkbenchSortDir = "asc" | "desc";

export type WorkbenchDataset = {
  rows: WorkbenchRow[];
  kpis: WorkbenchKpis;
  pendingCustomerCount: number;
  lastSynchronizationDate: string | null;
  documentTypes: string[];
  salespeople: string[];
};

function startOfDayMs(d: Date = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

function parseDateMs(value: unknown): number | null {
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

function formatDateDisplay(value: unknown): string {
  const ms = parseDateMs(value);
  if (ms == null) return "";
  return toDateKey(startOfDayMs(new Date(ms)));
}

function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((toMs - fromMs) / DAY_MS);
}

function reminderTriggerDates(
  dueDayMs: number,
  settings: CustomerReminderSettings
): { dueSoon: number; day60: number; day90: number } {
  return {
    dueSoon: dueDayMs - settings.beforeDueDays * DAY_MS,
    day60: dueDayMs + (60 - settings.before60Days) * DAY_MS,
    day90: dueDayMs + (90 - settings.before90Days) * DAY_MS,
  };
}

/**
 * Display Reminder Date from settings + Reminder Engine type (no engine changes).
 */
function resolveReminderDate(
  dueDayMs: number,
  settings: CustomerReminderSettings,
  reminderType: string | null,
  todayMs: number
): string | null {
  if (!settings.enabled) return null;
  const t = reminderTriggerDates(dueDayMs, settings);

  if (reminderType === "Due Soon") return toDateKey(t.dueSoon);
  if (reminderType === "60 Day Reminder") return toDateKey(t.day60);
  if (reminderType === "90 Day Reminder") return toDateKey(t.day90);

  const candidates = [t.dueSoon, t.day60, t.day90].sort((a, b) => a - b);
  const upcoming = candidates.find((ms) => ms >= todayMs);
  if (upcoming != null) return toDateKey(upcoming);
  return toDateKey(candidates[candidates.length - 1]!);
}

function workbenchPriority(args: {
  isPending: boolean;
  reminderDueToday: boolean;
  promiseToday: boolean;
  brokenPromise: boolean;
  daysOverdue: number;
  dueToday: boolean;
  daysUntilDue: number;
}): { label: WorkbenchPriorityLabel; rank: WorkbenchPriorityRank } {
  if (args.isPending) return { label: "Pending Customer", rank: 1 };
  if (args.reminderDueToday) return { label: "Reminder Today", rank: 2 };
  if (args.promiseToday) return { label: "Promise Today", rank: 3 };
  if (args.brokenPromise) return { label: "Broken Promise", rank: 4 };
  if (args.daysOverdue >= 90) return { label: "Critical (90+)", rank: 5 };
  if (args.daysOverdue > 0) return { label: "Overdue", rank: 6 };
  if (args.dueToday) return { label: "Due Today", rank: 7 };
  if (args.daysUntilDue > 0 && args.daysUntilDue <= 14) {
    return { label: "Due Soon", rank: 8 };
  }
  return { label: "Current", rank: 9 };
}

/**
 * Single coordinated read of all Workbench sources. Never writes.
 */
export async function loadWorkbenchDataset(
  now: Date = new Date()
): Promise<WorkbenchDataset> {
  const [
    custSnap,
    invSnap,
    pendingSnap,
    settingsMap,
    historySnap,
    activityLite,
    allPromises,
  ] = await Promise.all([
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers)),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)),
    loadAllReminderSettings(),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.importHistory)),
    listAllActivitiesLite(),
    listAllPromises(),
  ]);

  const lastActivityByCode = buildLastActivityByClientCode(activityLite);
  const promiseTodayCodes = customerCodesForPromiseFilter(
    allPromises,
    "promiseToday",
    now
  );
  const promiseTomorrowCodes = customerCodesForPromiseFilter(
    allPromises,
    "promiseTomorrow",
    now
  );
  const brokenPromiseCodes = customerCodesForPromiseFilter(
    allPromises,
    "brokenPromises",
    now
  );
  const upcomingPromiseCodes = customerCodesForPromiseFilter(
    allPromises,
    "upcomingPromises",
    now
  );
  const activePromiseCodes = customerCodesForPromiseFilter(
    allPromises,
    "activePromises",
    now
  );

  const customers: Array<{
    docId: string;
    clientCode: string;
    customerName: string;
    salesperson: string;
  }> = custSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      docId: d.id,
      clientCode:
        typeof data.clientCode === "string" ? data.clientCode.trim() : d.id,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
      salesperson:
        typeof data.salesperson === "string" ? data.salesperson : "",
    };
  });

  const customerByCode = new Map(
    customers.map((c) => [c.clientCode.trim(), c] as const)
  );

  const pendingNames: string[] = [];
  for (const d of pendingSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const st = typeof data.status === "string" ? data.status : "pending";
    if (st !== "pending" && st !== "Pending") continue;
    if (typeof data.customerName === "string" && data.customerName.trim()) {
      pendingNames.push(data.customerName.trim());
    }
  }
  const pendingNameSet = new Set(
    pendingNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );

  type RawInv = ReminderEngineInvoice & {
    documentType: string;
    invoiceDate: string | number | null;
  };

  const invoices: RawInv[] = invSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      invoiceNumber:
        typeof data.invoiceNumber === "string" ? data.invoiceNumber : d.id,
      clientCode:
        typeof data.clientCode === "string" && data.clientCode.trim()
          ? data.clientCode.trim()
          : null,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
      amount:
        typeof data.amount === "number"
          ? data.amount
          : typeof data.outstandingAmount === "number"
            ? data.outstandingAmount
            : 0,
      dueDate:
        typeof data.dueDate === "string" || typeof data.dueDate === "number"
          ? data.dueDate
          : null,
      status: typeof data.status === "string" ? data.status : "Outstanding",
      documentType:
        typeof data.documentType === "string" ? data.documentType : "",
      invoiceDate:
        typeof data.invoiceDate === "string" ||
        typeof data.invoiceDate === "number"
          ? data.invoiceDate
          : null,
    };
  });

  const statusCustomers = customers.map((c) => ({
    clientCode: c.clientCode,
    customerName: c.customerName,
  }));

  const statusIndex = buildCustomerStatusIndex({
    customers: statusCustomers,
    invoices,
    pendingCustomerNames: pendingNames,
    now,
  });

  const engineCustomers: ReminderEngineCustomer[] = statusCustomers;
  const engineInvoices: ReminderEngineInvoice[] = invoices;

  const remindersAll = computeReminders({
    customers: engineCustomers,
    invoices: engineInvoices,
    settingsByClientCode: settingsMap,
    pendingCustomerNames: pendingNameSet,
    now,
    todayOnly: false,
  });

  const remindersToday = computeReminders({
    customers: engineCustomers,
    invoices: engineInvoices,
    settingsByClientCode: settingsMap,
    pendingCustomerNames: pendingNameSet,
    now,
    todayOnly: true,
  });

  const reminderTypeByInvoice = new Map(
    remindersAll.map((r) => [r.invoiceNumber, r.reminderType] as const)
  );
  const reminderTodaySet = new Set(remindersToday.map((r) => r.invoiceNumber));

  let lastSynchronizationDate: string | null = null;
  for (const d of historySnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const ts =
      typeof data.importTimestamp === "string"
        ? data.importTimestamp
        : typeof data.completedAt === "string"
          ? data.completedAt
          : typeof data.importedAt === "string"
            ? data.importedAt
            : typeof data.createdAt === "string"
              ? data.createdAt
              : null;
    if (ts && (!lastSynchronizationDate || ts > lastSynchronizationDate)) {
      lastSynchronizationDate = ts;
    }
  }

  const todayMs = startOfDayMs(now);
  const rows: WorkbenchRow[] = [];

  for (const inv of invoices) {
    const code = (inv.clientCode || "").trim();
    const ref = code ? customerByCode.get(code) : undefined;
    const customerName = ref?.customerName || inv.customerName || "";
    const salesperson = ref?.salesperson || "";
    const customerDocId = ref?.docId || code;
    const isPending =
      pendingNameSet.has(customerName.trim().toLowerCase()) ||
      inv.status === "Pending Customer";

    const statusKey = statusIndexKey(code, customerName);
    const collectionStatus =
      statusIndex.get(statusKey)?.status ??
      (isPending ? "Pending Customer" : "Current");

    const dueMs = parseDateMs(inv.dueDate);
    const dueDayMs = dueMs != null ? startOfDayMs(new Date(dueMs)) : null;
    const daysUntilDue =
      dueDayMs != null ? daysBetween(todayMs, dueDayMs) : 0;
    const daysOverdue =
      dueDayMs != null ? Math.max(0, daysBetween(dueDayMs, todayMs)) : 0;
    const daysOutstanding =
      dueDayMs != null ? Math.max(0, daysBetween(dueDayMs, todayMs)) : 0;
    const dueToday =
      dueDayMs != null && toDateKey(dueDayMs) === toDateKey(todayMs);
    const reminderDueToday = reminderTodaySet.has(inv.invoiceNumber);

    const settings =
      (code && settingsMap.get(code)) ||
      getDefaultReminderSettings(code || customerName);

    const remType = reminderTypeByInvoice.get(inv.invoiceNumber) ?? null;
    const reminderDate =
      dueDayMs != null
        ? resolveReminderDate(dueDayMs, settings, remType, todayMs)
        : null;

    const promiseToday = Boolean(code && promiseTodayCodes.has(code));
    const promiseTomorrow = Boolean(code && promiseTomorrowCodes.has(code));
    const brokenPromise = Boolean(code && brokenPromiseCodes.has(code));
    const upcomingPromise = Boolean(code && upcomingPromiseCodes.has(code));
    const activePromise = Boolean(code && activePromiseCodes.has(code));

    const { label, rank } = workbenchPriority({
      isPending,
      reminderDueToday,
      promiseToday,
      brokenPromise,
      daysOverdue,
      dueToday,
      daysUntilDue,
    });

    const activitySummary = code
      ? lastActivityByCode.get(code)
      : undefined;

    rows.push({
      priority: label,
      priorityRank: rank,
      clientCode: code,
      customerName,
      customerDocId,
      invoiceNumber: inv.invoiceNumber,
      documentType: inv.documentType,
      invoiceDate: formatDateDisplay(inv.invoiceDate),
      dueDate: dueDayMs != null ? toDateKey(dueDayMs) : "",
      daysOutstanding,
      daysUntilDue,
      daysOverdue,
      reminderDate,
      amount: inv.amount,
      collectionStatus,
      salesperson,
      invoiceStatus: inv.status,
      lastActivity: activitySummary?.lastActivityType ?? null,
      lastContactDate: activitySummary?.lastContactAt
        ? activitySummary.lastContactAt.slice(0, 10)
        : null,
      reminderDueToday,
      dueToday,
      isOverdue: daysOverdue > 0,
      isCritical: daysOverdue >= 90,
      isPendingCustomer: isPending,
      promiseToday,
      promiseTomorrow,
      brokenPromise,
      upcomingPromise,
      activePromise,
    });
  }

  const outstandingRows = rows.filter((r) => r.invoiceStatus === "Outstanding");

  const kpis: WorkbenchKpis = {
    reminderDueToday: outstandingRows.filter((r) => r.reminderDueToday).length,
    dueToday: outstandingRows.filter((r) => r.dueToday).length,
    overdue: outstandingRows.filter((r) => r.isOverdue && !r.isCritical)
      .length,
    critical: outstandingRows.filter((r) => r.isCritical).length,
    pendingCustomers: pendingNames.length,
    totalOutstanding: outstandingRows.reduce((s, r) => s + r.amount, 0),
  };

  const documentTypes = [
    ...new Set(rows.map((r) => r.documentType).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));
  const salespeople = [
    ...new Set(rows.map((r) => r.salesperson).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b));

  return {
    rows,
    kpis,
    pendingCustomerCount: pendingNames.length,
    lastSynchronizationDate,
    documentTypes,
    salespeople,
  };
}

export const DEFAULT_WORKBENCH_FILTERS: WorkbenchFiltersState = {
  globalSearch: "",
  clientCode: "",
  customerName: "",
  invoiceNumber: "",
  salesperson: "",
  collectionStatus: "",
  quickFilter: "",
  amountMin: "",
  amountMax: "",
  dueDateFrom: "",
  dueDateTo: "",
  documentType: "",
  outstandingOnly: true,
};

export function filterWorkbenchRows(
  rows: WorkbenchRow[],
  filters: WorkbenchFiltersState
): WorkbenchRow[] {
  const g = filters.globalSearch.trim().toLowerCase();
  const codeQ = filters.clientCode.trim().toLowerCase();
  const nameQ = filters.customerName.trim().toLowerCase();
  const invQ = filters.invoiceNumber.trim().toLowerCase();
  const amountMin =
    filters.amountMin.trim() === "" ? null : Number(filters.amountMin);
  const amountMax =
    filters.amountMax.trim() === "" ? null : Number(filters.amountMax);

  return rows.filter((r) => {
    if (filters.outstandingOnly && r.invoiceStatus === "Settled") return false;

    if (filters.quickFilter === "reminderDueToday" && !r.reminderDueToday) {
      return false;
    }
    if (filters.quickFilter === "dueToday" && !r.dueToday) return false;
    if (filters.quickFilter === "overdue" && !(r.isOverdue && !r.isCritical)) {
      return false;
    }
    if (filters.quickFilter === "critical" && !r.isCritical) return false;
    if (filters.quickFilter === "pendingCustomer" && !r.isPendingCustomer) {
      return false;
    }
    if (filters.quickFilter === "promiseToday" && !r.promiseToday) {
      return false;
    }
    if (filters.quickFilter === "promiseTomorrow" && !r.promiseTomorrow) {
      return false;
    }
    if (filters.quickFilter === "brokenPromises" && !r.brokenPromise) {
      return false;
    }
    if (filters.quickFilter === "upcomingPromises" && !r.upcomingPromise) {
      return false;
    }
    if (filters.quickFilter === "activePromises" && !r.activePromise) {
      return false;
    }

    if (codeQ && !r.clientCode.toLowerCase().includes(codeQ)) return false;
    if (nameQ && !r.customerName.toLowerCase().includes(nameQ)) return false;
    if (invQ && !r.invoiceNumber.toLowerCase().includes(invQ)) return false;
    if (filters.salesperson && r.salesperson !== filters.salesperson) {
      return false;
    }
    if (
      filters.collectionStatus &&
      r.collectionStatus !== filters.collectionStatus
    ) {
      return false;
    }
    if (filters.documentType && r.documentType !== filters.documentType) {
      return false;
    }
    if (
      amountMin != null &&
      Number.isFinite(amountMin) &&
      r.amount < amountMin
    ) {
      return false;
    }
    if (
      amountMax != null &&
      Number.isFinite(amountMax) &&
      r.amount > amountMax
    ) {
      return false;
    }
    if (filters.dueDateFrom && (!r.dueDate || r.dueDate < filters.dueDateFrom)) {
      return false;
    }
    if (filters.dueDateTo && (!r.dueDate || r.dueDate > filters.dueDateTo)) {
      return false;
    }

    if (g) {
      const hay = [
        r.clientCode,
        r.customerName,
        r.invoiceNumber,
        r.documentType,
        r.salesperson,
        r.collectionStatus,
        r.priority,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(g)) return false;
    }

    return true;
  });
}

export function sortWorkbenchRows(
  rows: WorkbenchRow[],
  sortKey: WorkbenchSortKey,
  sortDir: WorkbenchSortDir
): WorkbenchRow[] {
  const dir = sortDir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case "priority":
        cmp = a.priorityRank - b.priorityRank;
        break;
      case "reminderDate":
        cmp = (a.reminderDate || "").localeCompare(b.reminderDate || "");
        break;
      case "dueDate":
        cmp = (a.dueDate || "").localeCompare(b.dueDate || "");
        break;
      case "daysOutstanding":
        cmp = a.daysOutstanding - b.daysOutstanding;
        break;
      case "amount":
        cmp = a.amount - b.amount;
        break;
      case "customer":
        cmp = a.customerName.localeCompare(b.customerName, undefined, {
          sensitivity: "base",
        });
        break;
      case "invoice":
        cmp = a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
          sensitivity: "base",
        });
        break;
      default:
        cmp = 0;
    }
    if (cmp === 0) {
      cmp = a.priorityRank - b.priorityRank;
    }
    return cmp * dir;
  });
}

export function computeWorkbenchSummary(
  rows: WorkbenchRow[]
): WorkbenchSummaryStats {
  const outstanding = rows.filter((r) => r.invoiceStatus === "Outstanding");
  const overdueDays = outstanding
    .filter((r) => r.daysOverdue > 0)
    .map((r) => r.daysOverdue);
  const averageDaysOverdue =
    overdueDays.length === 0
      ? 0
      : overdueDays.reduce((s, n) => s + n, 0) / overdueDays.length;

  let oldestInvoiceDate: string | null = null;
  for (const r of outstanding) {
    if (!r.invoiceDate) continue;
    if (!oldestInvoiceDate || r.invoiceDate < oldestInvoiceDate) {
      oldestInvoiceDate = r.invoiceDate;
    }
  }

  const customersDisplayed = new Set(
    rows
      .map((r) => r.clientCode || r.customerName.toLowerCase())
      .filter(Boolean)
  ).size;

  const pendingInView = new Set(
    rows
      .filter((r) => r.isPendingCustomer)
      .map((r) => r.customerName.trim().toLowerCase())
      .filter(Boolean)
  ).size;

  return {
    invoicesDisplayed: rows.length,
    outstandingAmount: outstanding.reduce((s, r) => s + r.amount, 0),
    averageDaysOverdue,
    oldestInvoiceDate,
    customersDisplayed,
    pendingCustomers: pendingInView,
  };
}
