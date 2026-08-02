/**
 * Query executor — load ax_* facts and normalise with credit-note rules (Sprint A5).
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../../firebase/firebaseConfig";
import { ANALYTICS_COLLECTIONS } from "../collections";
import { parseDateCell } from "../parser/dateParser";
import { applyCreditNoteToMeasures } from "./creditNoteEngine";
import {
  factsCacheKey,
  getCachedFacts,
  setCachedFacts,
} from "./factsCache";
import { safeNumber } from "./queryHelpers";
import type { AnalyticsFactRow } from "./queryTypes";

export { clearFactsCache, factsCacheStats } from "./factsCache";

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

/** Prefer stored ISO; re-parse legacy non-ISO date strings. */
function factDate(...candidates: unknown[]): string | null {
  for (const c of candidates) {
    const raw = str(c);
    if (!raw) continue;
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
    const parsed = parseDateCell(c);
    if (parsed.iso) return parsed.iso;
  }
  return null;
}

/**
 * Resolve line HT for facts.
 * When `amount` is present (FirstMag TOTAL_VENTE_HT mapped/imported), use only that
 * value — never replace with quantity × unitPrice (that invents Revenue HT).
 */
function resolveAmount(data: Record<string, unknown>): number {
  const amountPresent = Object.prototype.hasOwnProperty.call(data, "amount");
  if (amountPresent) {
    if (typeof data.amount === "number" && Number.isFinite(data.amount)) {
      return data.amount;
    }
    if (typeof data.amount === "string" && data.amount.trim() !== "") {
      const n = Number(
        String(data.amount).replace(/\s/g, "").replace(",", ".")
      );
      if (Number.isFinite(n)) return n;
    }
    return 0;
  }
  // Legacy docs with no amount field only
  const qty = safeNumber(data.quantity);
  const unit = safeNumber(data.unitPrice);
  if (qty !== 0 && unit !== 0) return qty * unit;
  return 0;
}

function mapSalesDoc(_id: string, data: Record<string, unknown>): AnalyticsFactRow {
  const invoiceNumber = str(data.invoiceNumber);
  const signed = applyCreditNoteToMeasures(invoiceNumber, {
    amount: resolveAmount(data),
    margin: safeNumber(data.margin),
    quantity: safeNumber(data.quantity),
    cases: safeNumber(data.cases),
    bottles: safeNumber(data.bottles),
  });
  const ticketCount = invoiceNumber ? 1 : 0;

  return {
    date: factDate(data.date),
    invoiceNumber,
    documentKind: signed.kind,
    sign: signed.sign,
    customerCode: str(data.customerCode),
    customerName: str(data.customerName),
    customerType:
      str(data.customerType) || str(data.customerTypeCode),
    // Do not treat sales channel (category/canal) as customer category.
    customerCategory: str(data.customerCategory),
    supplierName: str(data.supplierName),
    productCode: str(data.productCode),
    productName: str(data.productName),
    productGroup: str(data.productGroup) || str(data.rayon),
    brand: str(data.brand),
    collection: str(data.collection),
    salesperson: str(data.salesperson),
    country: str(data.country),
    warehouse: str(data.warehouse),
    category: str(data.category) || str(data.canal) || str(data.canalDeVente),
    unitPrice: safeNumber(data.unitPrice),
    discount: safeNumber(data.discount),
    cost: safeNumber(data.cost),
    unitCost: safeNumber(data.unitCost),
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
    amount: resolveAmount(data),
    margin: 0,
    quantity: 0,
  });
  const outstandingRaw = safeNumber(
    data.outstandingAmount ?? data.outstanding ?? data.amount
  );
  const outstanding =
    signed.kind === "creditNote" ? -Math.abs(outstandingRaw) : outstandingRaw;

  return {
    date: factDate(data.date, data.invoiceDate),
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
    unitPrice: 0,
    discount: 0,
    cost: 0,
    unitCost: 0,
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
    date: factDate(data.paymentDate, data.date),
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
    unitPrice: 0,
    discount: 0,
    cost: 0,
    unitCost: 0,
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
    date: factDate(data.snapshotDate, data.date),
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
    unitPrice: unitValue,
    discount: 0,
    cost: 0,
    unitCost: unitValue,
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

type EnrichMaps = {
  customersByCode: Map<string, Record<string, unknown>>;
  productsByCode: Map<string, Record<string, unknown>>;
};

async function loadEnrichMaps(): Promise<EnrichMaps> {
  const customersByCode = new Map<string, Record<string, unknown>>();
  const productsByCode = new Map<string, Record<string, unknown>>();

  const [custSnap, prodSnap] = await Promise.all([
    getDocs(collection(db, ANALYTICS_COLLECTIONS.customers)),
    getDocs(collection(db, ANALYTICS_COLLECTIONS.products)),
  ]);

  custSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const code = str(data.customerCode);
    if (code) customersByCode.set(code.toLowerCase(), data);
  });
  prodSnap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const code = str(data.productCode);
    if (code) productsByCode.set(code.toLowerCase(), data);
    const name = str(data.productName);
    if (name && !productsByCode.has(name.toLowerCase())) {
      productsByCode.set(name.toLowerCase(), data);
    }
  });

  return { customersByCode, productsByCode };
}

function enrichFact(row: AnalyticsFactRow, maps: EnrichMaps): AnalyticsFactRow {
  const next = { ...row };

  if (row.customerCode) {
    const c = maps.customersByCode.get(row.customerCode.toLowerCase());
    if (c) {
      next.customerName = next.customerName || str(c.customerName);
      next.customerType =
        next.customerType ||
        str(c.customerType);
      // Prefer explicit type; do not overwrite with canal/category (sales channel).
      if (!next.customerCategory) {
        next.customerCategory =
          str(c.category) || str(c.customerCategory) || str(c.canal);
      }
      if (!next.category) {
        next.category = str(c.canal) || str(c.category);
      }
      next.salesperson = next.salesperson || str(c.salesperson);
      next.country = next.country || str(c.country);
    }
  }

  const productKey = (row.productCode || row.productName || "").toLowerCase();
  if (productKey) {
    const p = maps.productsByCode.get(productKey);
    if (p) {
      next.productName = next.productName || str(p.productName);
      next.productCode = next.productCode || str(p.productCode);
      next.brand = next.brand || str(p.brand);
      next.collection = next.collection || str(p.collection);
      next.supplierName = next.supplierName || str(p.supplierName);
      next.productGroup = next.productGroup || str(p.productGroup);
    }
  }

  return next;
}

/**
 * Load fact rows from Analytics collections only (`ax_*`).
 * Prefer sales transactions; supplement with invoices/payments/stock.
 * Joins customer master + product dims when codes match.
 */
export async function loadAnalyticsFacts(options?: {
  includeSales?: boolean;
  includeInvoices?: boolean;
  includePayments?: boolean;
  includeStock?: boolean;
  /** Bypass in-memory facts cache (e.g. after Refresh). */
  skipCache?: boolean;
}): Promise<AnalyticsFactRow[]> {
  const includeSales = options?.includeSales !== false;
  const includeInvoices = options?.includeInvoices !== false;
  const includePayments = options?.includePayments !== false;
  const includeStock = options?.includeStock !== false;

  const key = factsCacheKey({
    includeSales,
    includeInvoices,
    includePayments,
    includeStock,
  });
  if (!options?.skipCache) {
    const hit = getCachedFacts(key);
    if (hit) return hit;
  }

  const facts: AnalyticsFactRow[] = [];
  const maps = await loadEnrichMaps();

  if (includeSales) {
    const snap = await getDocs(
      collection(db, ANALYTICS_COLLECTIONS.salesTransactions)
    );
    snap.forEach((d) => {
      facts.push(
        enrichFact(
          mapSalesDoc(d.id, d.data() as Record<string, unknown>),
          maps
        )
      );
    });
  }

  const hasSales = facts.some((f) => f.source === "sales");

  // Invoices contribute revenue only when Journal de Vente sales are absent.
  // When sales exist, invoices only feed outstanding (no double-count).
  if (includeInvoices) {
    const snap = await getDocs(collection(db, ANALYTICS_COLLECTIONS.invoices));
    snap.forEach((d) => {
      const row = enrichFact(
        mapInvoiceDoc(d.data() as Record<string, unknown>),
        maps
      );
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
      facts.push(
        enrichFact(
          mapPaymentDoc(d.data() as Record<string, unknown>),
          maps
        )
      );
    });
  }

  if (includeStock) {
    const snap = await getDocs(
      collection(db, ANALYTICS_COLLECTIONS.stockSnapshots)
    );
    snap.forEach((d) => {
      facts.push(
        enrichFact(mapStockDoc(d.data() as Record<string, unknown>), maps)
      );
    });
  }

  setCachedFacts(key, facts);
  return facts;
}

/** In-memory fact source for tests / preloaded datasets (no Firestore). */
export function factsFromMemory(rows: AnalyticsFactRow[]): AnalyticsFactRow[] {
  return rows;
}
