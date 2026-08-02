/**
 * Sales transaction repository (ax_salesTransactions) — Sprint A4.
 * Also plans related salesperson upserts.
 */

import type { ParsedRow } from "../../../models/parser";
import type { EntityChange } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { salesTxDocId, toAnalyticsDocId } from "../../../utils/docIds";
import { productKeyFromRow } from "./productRepository";
import {
  loadAllDocs,
  setMergeOp,
  shallowChanged,
} from "./analyticsRepository";
import type { BatchOp } from "./batchWriter";

export async function planSalespersonUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.salespersons);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const name = String(row.values.salesperson ?? "").trim();
    if (!name) continue;
    const id = toAnalyticsDocId(name);
    if (seen.has(id)) continue;
    seen.add(id);
    const data: Record<string, unknown> = {
      salespersonName: name,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.salespersons, id, data));
      changes.push({ entity: "salesperson", key: name, kind: "create" });
    } else {
      changes.push({ entity: "salesperson", key: name, kind: "skip" });
    }
  }
  return { ops, changes };
}

export async function planSalesUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.salesTransactions);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];

  for (const row of rows) {
    const invoiceNumber = String(row.values.invoiceNumber ?? "").trim();
    const productKey = productKeyFromRow(row) || "";
    const date = String(row.values.date ?? "").trim();
    const id = salesTxDocId(
      invoiceNumber,
      productKey,
      row.rowIndex,
      date
    );

    const quantity =
      typeof row.values.quantity === "number" ? row.values.quantity : null;
    const unitPrice =
      typeof row.values.unitPrice === "number" ? row.values.unitPrice : null;
    // When FirstMag TOTAL_VENTE_HT (amount) is mapped, never invent HT from qty × price.
    const amountColumnMapped = Object.prototype.hasOwnProperty.call(
      row.values,
      "amount"
    );
    let amount =
      typeof row.values.amount === "number" ? row.values.amount : null;
    if (
      !amountColumnMapped &&
      amount == null &&
      quantity != null &&
      unitPrice != null &&
      Number.isFinite(quantity * unitPrice)
    ) {
      amount = quantity * unitPrice;
    }

    const data: Record<string, unknown> = {
      invoiceNumber: invoiceNumber || null,
      date: date || null,
      customerCode: String(row.values.customerCode ?? "").trim() || null,
      customerName: String(row.values.customerName ?? "").trim() || null,
      customerType: String(row.values.customerType ?? "").trim() || null,
      customerTypeCode:
        String(row.values.customerTypeCode ?? "").trim() || null,
      // Sales channel / canal de vente
      category: String(row.values.category ?? "").trim() || null,
      productCode: String(row.values.productCode ?? "").trim() || null,
      productName: String(row.values.productName ?? "").trim() || null,
      // Rayon
      productGroup: String(row.values.productGroup ?? "").trim() || null,
      quantity,
      unitPrice,
      amount,
      discount:
        typeof row.values.discount === "number" ? row.values.discount : null,
      margin:
        typeof row.values.margin === "number" ? row.values.margin : null,
      cost: typeof row.values.cost === "number" ? row.values.cost : null,
      unitCost:
        typeof row.values.unitCost === "number" ? row.values.unitCost : null,
      salesperson: String(row.values.salesperson ?? "").trim() || null,
      brand: String(row.values.brand ?? "").trim() || null,
      collection: String(row.values.collection ?? "").trim() || null,
      supplierName: String(row.values.supplierName ?? "").trim() || null,
      warehouse: String(row.values.warehouse ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };

    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.salesTransactions, id, data));
      changes.push({ entity: "sales", key: id, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [
        "quantity",
        "unitPrice",
        "amount",
        "discount",
        "margin",
        "cost",
        "unitCost",
        "customerCode",
        "customerName",
        "customerType",
        "customerTypeCode",
        "category",
        "productCode",
        "productName",
        "productGroup",
        "salesperson",
        "brand",
        "collection",
        "supplierName",
        "warehouse",
      ]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.salesTransactions, id, data));
        changes.push({
          entity: "sales",
          key: id,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "sales", key: id, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
