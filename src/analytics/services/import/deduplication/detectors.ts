/**
 * Deduplication detectors (Sprint A4).
 */

import type { ParsedRow } from "../../../models/parser";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { toAnalyticsDocId, paymentDocId, stockSnapshotDocId } from "../../../utils/docIds";
import { loadAllDocIds } from "../persistence/analyticsRepository";
import { productKeyFromRow } from "../persistence/productRepository";

export type DedupeHit = {
  key: string;
  rowIndexes: number[];
  existsInDb: boolean;
};

export async function detectDuplicateCustomers(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.customers);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const code = String(r.values.customerCode ?? "").trim();
    if (!code) return;
    const id = toAnalyticsDocId(code);
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}

export async function detectDuplicateSuppliers(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.suppliers);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const name = String(r.values.supplierName ?? "").trim();
    if (!name) return;
    const id = toAnalyticsDocId(name);
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}

export async function detectDuplicateProducts(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.products);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const key = productKeyFromRow(r);
    if (!key) return;
    const id = toAnalyticsDocId(key);
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}

export async function detectDuplicateInvoices(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.invoices);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const inv = String(r.values.invoiceNumber ?? "").trim();
    if (!inv) return;
    const id = toAnalyticsDocId(inv);
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}

export async function detectDuplicatePayments(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.payments);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const invoiceNumber = String(r.values.invoiceNumber ?? "").trim();
    const paymentDate = String(r.values.date ?? "").trim();
    const amount = r.values.amount ?? "";
    const reference = String(
      r.values.paymentReference ?? r.values.reference ?? ""
    ).trim();
    if (!invoiceNumber && !reference) return;
    const id = paymentDocId(
      reference,
      invoiceNumber,
      paymentDate,
      amount as string | number
    );
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}

export async function detectDuplicateStock(
  rows: ParsedRow[]
): Promise<{ existingKeys: Set<string>; inFileDupes: DedupeHit[] }> {
  const existingKeys = await loadAllDocIds(ANALYTICS_COLLECTIONS.stockSnapshots);
  const map = new Map<string, number[]>();
  rows.forEach((r, i) => {
    const productKey = productKeyFromRow(r);
    if (!productKey) return;
    const date =
      String(r.values.date ?? "").trim() ||
      new Date().toISOString().slice(0, 10);
    const warehouse = String(r.values.warehouse ?? "").trim() || "GOODLANDS";
    const id = stockSnapshotDocId(date, warehouse, productKey);
    const list = map.get(id) || [];
    list.push(i);
    map.set(id, list);
  });
  const inFileDupes: DedupeHit[] = [];
  map.forEach((rowIndexes, key) => {
    if (rowIndexes.length > 1 || existingKeys.has(key)) {
      inFileDupes.push({
        key,
        rowIndexes,
        existsInDb: existingKeys.has(key),
      });
    }
  });
  return { existingKeys, inFileDupes };
}
