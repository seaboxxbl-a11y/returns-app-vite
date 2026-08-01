/**
 * Credit Control Dashboard — read-only aggregates (Sprint 5).
 *
 * Reads ONLY:
 * - cc_invoices
 * - cc_pendingCustomers
 * - cc_importHistory
 *
 * No Firestore writes.
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { Invoice, InvoiceStatus } from "../types";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type DashboardCustomerBalance = {
  key: string;
  clientCode: string | null;
  customerName: string;
  outstandingBalance: number;
  invoiceCount: number;
};

export type DashboardOverdueInvoice = {
  invoiceNumber: string;
  customerName: string;
  clientCode: string | null;
  amount: number;
  dueDate: string;
  daysOverdue: number;
  status: InvoiceStatus;
};

export type DashboardImportHistoryRow = {
  id: string;
  importBatchId: string;
  importTimestamp: string;
  fileName: string;
  importedBy: string;
  importStatus: string;
  invoicesCreated: number;
  invoicesSettled: number;
  invoicesReopened: number;
  durationMs: number;
};

export type CreditControlDashboardData = {
  totalOutstandingAmount: number;
  totalOverdueAmount: number;
  outstandingInvoiceCount: number;
  overdueInvoiceCount: number;
  customersWithOutstanding: number;
  pendingCustomersCount: number;
  lastSynchronizationDate: string | null;
  topCustomers: DashboardCustomerBalance[];
  oldestOverdueInvoices: DashboardOverdueInvoice[];
  recentImportHistory: DashboardImportHistoryRow[];
};

function isOpenStatus(status: string): boolean {
  return status === "Outstanding" || status === "Pending Customer";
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

function startOfTodayMs(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function daysOverdueFromDue(dueMs: number, todayMs: number): number {
  return Math.max(0, Math.floor((todayMs - dueMs) / 86_400_000));
}

function mapInvoice(id: string, data: Record<string, unknown>): Invoice {
  const statusRaw = typeof data.status === "string" ? data.status : "";
  const status: InvoiceStatus =
    statusRaw === "Settled"
      ? "Settled"
      : statusRaw === "Pending Customer"
        ? "Pending Customer"
        : "Outstanding";

  const amount =
    typeof data.amount === "number"
      ? data.amount
      : typeof data.outstandingAmount === "number"
        ? data.outstandingAmount
        : 0;

  return {
    id,
    invoiceNumber:
      typeof data.invoiceNumber === "string" ? data.invoiceNumber : id,
    clientCode:
      typeof data.clientCode === "string" && data.clientCode.trim()
        ? data.clientCode.trim()
        : null,
    customerName:
      typeof data.customerName === "string"
        ? data.customerName
        : typeof data.customerReference === "string"
          ? data.customerReference
          : "",
    amount,
    documentType:
      typeof data.documentType === "string" ? data.documentType : "",
    invoiceDate:
      typeof data.invoiceDate === "string" || typeof data.invoiceDate === "number"
        ? data.invoiceDate
        : null,
    dueDate:
      typeof data.dueDate === "string" || typeof data.dueDate === "number"
        ? data.dueDate
        : null,
    status,
    createdDate: null,
    lastUpdated: null,
    lastImportedAt: null,
    importBatchId:
      typeof data.importBatchId === "string" ? data.importBatchId : null,
  };
}

function mapHistory(
  id: string,
  data: Record<string, unknown>
): DashboardImportHistoryRow {
  const importTimestamp =
    typeof data.importTimestamp === "string"
      ? data.importTimestamp
      : typeof data.importDate === "string"
        ? data.importDate
        : "";
  const importStatus =
    typeof data.importStatus === "string"
      ? data.importStatus
      : data.success === false
        ? "Failed"
        : "Success";

  return {
    id,
    importBatchId:
      typeof data.importBatchId === "string"
        ? data.importBatchId
        : typeof data.batchId === "string"
          ? data.batchId
          : id,
    importTimestamp,
    fileName: typeof data.fileName === "string" ? data.fileName : "",
    importedBy: typeof data.importedBy === "string" ? data.importedBy : "",
    importStatus,
    invoicesCreated:
      typeof data.invoicesCreated === "number"
        ? data.invoicesCreated
        : typeof data.newInvoices === "number"
          ? data.newInvoices
          : 0,
    invoicesSettled:
      typeof data.invoicesSettled === "number" ? data.invoicesSettled : 0,
    invoicesReopened:
      typeof data.invoicesReopened === "number" ? data.invoicesReopened : 0,
    durationMs: typeof data.durationMs === "number" ? data.durationMs : 0,
  };
}

function customerKey(inv: Invoice): string {
  if (inv.clientCode) return `code:${inv.clientCode}`;
  return `name:${(inv.customerName || "").trim().toLowerCase() || inv.id}`;
}

/**
 * Load all dashboard metrics in parallel (three getDocs only).
 */
export async function loadCreditControlDashboard(): Promise<CreditControlDashboardData> {
  const [invSnap, pendingSnap, historySnap] = await Promise.all([
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.importHistory)),
  ]);

  const invoices = invSnap.docs.map((d) =>
    mapInvoice(d.id, d.data() as Record<string, unknown>)
  );

  const todayMs = startOfTodayMs();
  const open = invoices.filter((i) => isOpenStatus(i.status));

  let totalOutstandingAmount = 0;
  let totalOverdueAmount = 0;
  let overdueInvoiceCount = 0;
  const overdueList: DashboardOverdueInvoice[] = [];
  const balanceByCustomer = new Map<string, DashboardCustomerBalance>();

  for (const inv of open) {
    totalOutstandingAmount += inv.amount;
    const key = customerKey(inv);
    const cur = balanceByCustomer.get(key) ?? {
      key,
      clientCode: inv.clientCode,
      customerName: inv.customerName,
      outstandingBalance: 0,
      invoiceCount: 0,
    };
    cur.outstandingBalance += inv.amount;
    cur.invoiceCount += 1;
    if (!cur.customerName && inv.customerName) cur.customerName = inv.customerName;
    if (!cur.clientCode && inv.clientCode) cur.clientCode = inv.clientCode;
    balanceByCustomer.set(key, cur);

    const dueMs = parseDateMs(inv.dueDate);
    if (dueMs != null && dueMs < todayMs) {
      overdueInvoiceCount += 1;
      totalOverdueAmount += inv.amount;
      overdueList.push({
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customerName,
        clientCode: inv.clientCode,
        amount: inv.amount,
        dueDate:
          typeof inv.dueDate === "string"
            ? inv.dueDate
            : new Date(dueMs).toISOString().slice(0, 10),
        daysOverdue: daysOverdueFromDue(dueMs, todayMs),
        status: inv.status,
      });
    }
  }

  const topCustomers = [...balanceByCustomer.values()]
    .sort((a, b) => b.outstandingBalance - a.outstandingBalance)
    .slice(0, 10);

  const oldestOverdueInvoices = overdueList
    .sort((a, b) => {
      if (b.daysOverdue !== a.daysOverdue) return b.daysOverdue - a.daysOverdue;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 10);

  let pendingCustomersCount = 0;
  for (const d of pendingSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const status = typeof data.status === "string" ? data.status : "pending";
    if (status === "pending" || status === "Pending") {
      pendingCustomersCount += 1;
    }
  }

  const historyRows = historySnap.docs.map((d) =>
    mapHistory(d.id, d.data() as Record<string, unknown>)
  );
  historyRows.sort((a, b) =>
    (b.importTimestamp || "").localeCompare(a.importTimestamp || "")
  );

  const recentImportHistory = historyRows.slice(0, 10);

  const lastSuccess = historyRows.find(
    (h) =>
      h.importStatus === "Success" ||
      h.importStatus.toLowerCase() === "success"
  );

  return {
    totalOutstandingAmount,
    totalOverdueAmount,
    outstandingInvoiceCount: open.length,
    overdueInvoiceCount,
    customersWithOutstanding: balanceByCustomer.size,
    pendingCustomersCount,
    lastSynchronizationDate: lastSuccess?.importTimestamp ?? null,
    topCustomers,
    oldestOverdueInvoices,
    recentImportHistory,
  };
}
