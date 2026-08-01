/**
 * Customer Account (ledger) — read-only (Sprint 6).
 *
 * Reads ONLY:
 * - cc_referenceCustomers
 * - cc_invoices
 *
 * No Firestore writes.
 */

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { Invoice, InvoiceStatus } from "../types";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type CustomerAccountInfo = {
  id: string;
  clientCode: string;
  customerName: string;
  salesperson: string;
  category: string;
  creditTerms: string;
  brn: string;
  vatNumber: string;
};

export type CustomerAccountLedgerRow = {
  invoiceNumber: string;
  documentType: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  status: InvoiceStatus;
  daysOverdue: number;
  /** True when open and past due. */
  isOverdue: boolean;
  lastImportedAt: string | null;
};

export type CustomerAccountSummary = {
  currentBalance: number;
  outstandingBalance: number;
  overdueBalance: number;
  openInvoiceCount: number;
  settledInvoiceCount: number;
  pendingCustomerInvoiceCount: number;
  lastSynchronizationDate: string | null;
};

export type CustomerAccountData = {
  customer: CustomerAccountInfo;
  summary: CustomerAccountSummary;
  invoices: CustomerAccountLedgerRow[];
};

function strField(
  fields: Record<string, unknown>,
  keys: string[]
): string {
  for (const key of keys) {
    const v = fields[key];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  // case-insensitive fallback
  const lowerMap = new Map(
    Object.keys(fields).map((k) => [k.toLowerCase(), k] as const)
  );
  for (const key of keys) {
    const actual = lowerMap.get(key.toLowerCase());
    if (!actual) continue;
    const v = fields[actual];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return "";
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

function formatDateDisplay(value: unknown): string {
  const ms = parseDateMs(value);
  if (ms == null) {
    return typeof value === "string" ? value : "";
  }
  return new Date(ms).toISOString().slice(0, 10);
}

function startOfTodayMs(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function mapInvoice(id: string, data: Record<string, unknown>): Invoice {
  const statusRaw = typeof data.status === "string" ? data.status : "";
  const status: InvoiceStatus =
    statusRaw === "Settled"
      ? "Settled"
      : statusRaw === "Pending Customer"
        ? "Pending Customer"
        : "Outstanding";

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
    amount:
      typeof data.amount === "number"
        ? data.amount
        : typeof data.outstandingAmount === "number"
          ? data.outstandingAmount
          : 0,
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
    lastImportedAt:
      typeof data.lastImportedAt === "string"
        ? data.lastImportedAt
        : typeof data.lastImportedAt === "number"
          ? String(data.lastImportedAt)
          : null,
    importBatchId:
      typeof data.importBatchId === "string" ? data.importBatchId : null,
  };
}

function mapCustomer(
  id: string,
  fields: Record<string, unknown>
): CustomerAccountInfo {
  return {
    id,
    clientCode: strField(fields, ["clientCode", "ClientCode", "client_code"]),
    customerName: strField(fields, [
      "customerName",
      "CustomerName",
      "customer_name",
      "nom",
    ]),
    salesperson: strField(fields, [
      "salesperson",
      "Salesperson",
      "salesPerson",
    ]),
    category: strField(fields, ["category", "Category"]),
    creditTerms: strField(fields, [
      "creditTerms",
      "CreditTerms",
      "credit_terms",
      "creditTerm",
      "terms",
    ]),
    brn: strField(fields, ["brn", "BRN", "businessRegistrationNumber"]),
    vatNumber: strField(fields, [
      "vatNumber",
      "VATNumber",
      "vat",
      "VAT",
      "vatNo",
      "tva",
    ]),
  };
}

/**
 * Load reference customer + all invoices for that Client Code.
 */
export async function loadCustomerAccount(
  customerDocId: string
): Promise<CustomerAccountData | null> {
  const refSnap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, customerDocId)
  );
  if (!refSnap.exists()) return null;

  const customer = mapCustomer(
    refSnap.id,
    refSnap.data() as Record<string, unknown>
  );
  const clientCode = customer.clientCode.trim();

  const invSnap = await getDocs(
    collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)
  );
  const todayMs = startOfTodayMs();

  const invoices: CustomerAccountLedgerRow[] = [];
  for (const d of invSnap.docs) {
    const inv = mapInvoice(d.id, d.data() as Record<string, unknown>);
    const invCode = (inv.clientCode || "").trim();
    if (!clientCode || invCode !== clientCode) continue;

    const dueMs = parseDateMs(inv.dueDate);
    const isOpen =
      inv.status === "Outstanding" || inv.status === "Pending Customer";
    const isOverdue = isOpen && dueMs != null && dueMs < todayMs;
    const daysOverdue =
      isOverdue && dueMs != null
        ? Math.max(0, Math.floor((todayMs - dueMs) / 86_400_000))
        : 0;

    invoices.push({
      invoiceNumber: inv.invoiceNumber,
      documentType: inv.documentType,
      invoiceDate: formatDateDisplay(inv.invoiceDate),
      dueDate: formatDateDisplay(inv.dueDate),
      amount: inv.amount,
      status: inv.status,
      daysOverdue,
      isOverdue,
      lastImportedAt:
        typeof inv.lastImportedAt === "string" ? inv.lastImportedAt : null,
    });
  }

  invoices.sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  let outstandingBalance = 0;
  let overdueBalance = 0;
  let currentBalance = 0;
  let openInvoiceCount = 0;
  let settledInvoiceCount = 0;
  let pendingCustomerInvoiceCount = 0;
  let lastSync: string | null = null;

  for (const row of invoices) {
    if (row.status === "Outstanding") {
      outstandingBalance += row.amount;
      currentBalance += row.amount;
      openInvoiceCount += 1;
      if (row.isOverdue) overdueBalance += row.amount;
    } else if (row.status === "Pending Customer") {
      pendingCustomerInvoiceCount += 1;
      currentBalance += row.amount;
      openInvoiceCount += 1;
      if (row.isOverdue) overdueBalance += row.amount;
    } else if (row.status === "Settled") {
      settledInvoiceCount += 1;
    }
    if (
      row.lastImportedAt &&
      (!lastSync || row.lastImportedAt > lastSync)
    ) {
      lastSync = row.lastImportedAt;
    }
  }

  return {
    customer,
    summary: {
      currentBalance,
      outstandingBalance,
      overdueBalance,
      openInvoiceCount,
      settledInvoiceCount,
      pendingCustomerInvoiceCount,
      lastSynchronizationDate: lastSync,
    },
    invoices,
  };
}
