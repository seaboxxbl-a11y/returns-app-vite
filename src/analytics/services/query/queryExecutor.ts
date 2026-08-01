/**
 * Query executor — load ax_* facts and normalise with credit-note rules (Sprint A5).
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../../firebase/firebaseConfig";
import { ANALYTICS_COLLECTIONS } from "../collections";
import { applyCreditNoteToMeasures } from "./creditNoteEngine";
import { safeNumber } from "./queryHelpers";
import type { AnalyticsFactRow } from "./queryTypes";

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function mapSalesDoc(id: string, data: Record<string, unknown>): AnalyticsFactRow {
  const invoiceNumber = str(data.invoiceNumber);
  const signed = applyCreditNoteToMeasures(invoiceNumber, {
    amount: safeNumber(data.amount),
    margin: safeNumber(data.margin),
    quantity: safeNumber(data.quantity),
    cases: safeNumber(data.cases),
    bottles: safeNumber(data.bottles),
  });
  const ticketCount = invoiceNumber ? 1 : 0;

  return {
    date: str(data.date),
    invoiceNumber,
    documentKind: signed.kind,
    sign: signed.sign,
    customerCode: str(data.customerCode),
    customerName: str(data.customerName),
    customerType: str(data.customerType),
    customerCategory: str(data.customerCategory) || str(data.category),
    supplierName: str(data.supplierName),
    productCode: str(data.productCode),
    productName: str(data.productName),
    productGroup: str(data.productGroup),
    brand: str(data.brand),
    collection: str(data.collection),
    salesperson: str(data.salesperson),
    country: str(data.country),
    warehouse: str(data.warehouse),
    category: str(data.category),
    rawAmount: signed.rawAmount,
    amount: signed.amount,
    rawMargin: signed.rawMargin,
    margin: signed.margin,
    rawQuantity: signed.rawQuantity,
    quantity: signed.quantity,
    rawCases: signed.rawCases,
    cases: signed.cases,
    rawBottles: signed.rawBottles,
    bottles: signed.bottles,
    ticketCount,
    outstanding: 0,
    paymentAmount: 0,
    stockQty: 0,
    inventoryValue: 0,
    source: "sales",
  };
}

function mapInvoiceDoc(data: Record<string, unknown>): AnalyticsFactRow {
  const invoiceNumber = str(data.invoiceNumber);
  const signed = applyCreditNoteToMeasures(invoiceNumber, {
    amount: safeNumber(data.amount),
    margin: 0,
    quantity: 0,
  });
  const outstandingRaw = safeNumber(
    data.outstandingAmount ?? data.outstanding ?? data.amount
  );
  const outstanding =
    signed.kind === "creditNote" ? -Math.abs(outstandingRaw) : outstandingRaw;

  return {
    date: str(data.date) || str(data.invoiceDate),
    invoiceNumber,
    documentKind: signed.kind,
    sign: signed.sign,
    customerCode: str(data.customerCode),
    customerName: str(data.customerName),
    customerType: null,
    customerCategory: null,
    supplierName: null,
    productCode: null,
    productName: null,
    productGroup: null,
    brand: null,
    collection: null,
    salesperson: str(data.salesperson),
    country: null,
    warehouse: null,
    category: null,
    rawAmount: signed.rawAmount,
    amount: signed.amount,
    rawMargin: 0,
    margin: 0,
    rawQuantity: 0,
    quantity: 0,
    rawCases: 0,
    cases: 0,
    rawBottles: 0,
    bottles: 0,
    ticketCount: invoiceNumber ? 1 : 0,
    outstanding,
    paymentAmount: 0,
    stockQty: 0,
    inventoryValue: 0,
    source: "invoice",
  };
}

function mapPaymentDoc(data: Record<string, unknown>): AnalyticsFactRow {
  return {
    date: str(data.paymentDate) || str(data.date),
    invoiceNumber: str(data.invoiceNumber),
    documentKind: "other",
    sign: 1,
    customerCode: str(data.customerCode),
    customerName: str(data.customerName),
    customerType: null,
    customerCategory: null,
    supplierName: null,
    productCode: null,
    productName: null,
    productGroup: null,
    brand: null,
    collection: null,
    salesperson: null,
    country: null,
    warehouse: null,
    category: null,
    rawAmount: 0,
    amount: 0,
    rawMargin: 0,
    margin: 0,
    rawQuantity: 0,
    quantity: 0,
    rawCases: 0,
    cases: 0,
    rawBottles: 0,
    bottles: 0,
    ticketCount: 0,
    outstanding: 0,
    paymentAmount: safeNumber(data.amount),
    stockQty: 0,
    inventoryValue: 0,
    source: "payment",
  };
}

function mapStockDoc(data: Record<string, unknown>): AnalyticsFactRow {
  const qty = safeNumber(data.quantityOnHand ?? data.stockQty);
  const unitValue = safeNumber(data.unitValue ?? data.unitPrice);
  return {
    date: str(data.snapshotDate) || str(data.date),
    invoiceNumber: null,
    documentKind: "other",
    sign: 1,
    customerCode: null,
    customerName: null,
    customerType: null,
    customerCategory: null,
    supplierName: str(data.supplierName),
    productCode: str(data.productCode),
    productName: str(data.productName),
    productGroup: null,
    brand: str(data.brand),
    collection: str(data.collection),
    salesperson: null,
    country: null,
    warehouse: str(data.warehouseCode) || str(data.warehouse),
    category: null,
    rawAmount: 0,
    amount: 0,
    rawMargin: 0,
    margin: 0,
    rawQuantity: 0,
    quantity: 0,
    rawCases: 0,
    cases: 0,
    rawBottles: 0,
    bottles: 0,
    ticketCount: 0,
    outstanding: 0,
    paymentAmount: 0,
    stockQty: qty,
    inventoryValue: qty * unitValue,
    source: "stock",
  };
}

/**
 * Load fact rows from Analytics collections only (`ax_*`).
 * Prefer sales transactions; supplement with invoices/payments/stock.
 */
export async function loadAnalyticsFacts(options?: {
  includeSales?: boolean;
  includeInvoices?: boolean;
  includePayments?: boolean;
  includeStock?: boolean;
}): Promise<AnalyticsFactRow[]> {
  const includeSales = options?.includeSales !== false;
  const includeInvoices = options?.includeInvoices !== false;
  const includePayments = options?.includePayments !== false;
  const includeStock = options?.includeStock !== false;

  const facts: AnalyticsFactRow[] = [];

  if (includeSales) {
    const snap = await getDocs(
      collection(db, ANALYTICS_COLLECTIONS.salesTransactions)
    );
    snap.forEach((d) => {
      facts.push(mapSalesDoc(d.id, d.data() as Record<string, unknown>));
    });
  }

  const hasSales = facts.some((f) => f.source === "sales");

  // Invoices contribute revenue only when Journal de Vente sales are absent.
  // When sales exist, invoices only feed outstanding (no double-count).
  if (includeInvoices) {
    const snap = await getDocs(collection(db, ANALYTICS_COLLECTIONS.invoices));
    snap.forEach((d) => {
      const row = mapInvoiceDoc(d.data() as Record<string, unknown>);
      if (hasSales) {
        row.rawAmount = 0;
        row.amount = 0;
        row.ticketCount = 0;
      }
      facts.push(row);
    });
  }

  if (includePayments) {
    const snap = await getDocs(collection(db, ANALYTICS_COLLECTIONS.payments));
    snap.forEach((d) => {
      facts.push(mapPaymentDoc(d.data() as Record<string, unknown>));
    });
  }

  if (includeStock) {
    const snap = await getDocs(
      collection(db, ANALYTICS_COLLECTIONS.stockSnapshots)
    );
    snap.forEach((d) => {
      facts.push(mapStockDoc(d.data() as Record<string, unknown>));
    });
  }

  return facts;
}

/** In-memory fact source for tests / preloaded datasets (no Firestore). */
export function factsFromMemory(rows: AnalyticsFactRow[]): AnalyticsFactRow[] {
  return rows;
}
