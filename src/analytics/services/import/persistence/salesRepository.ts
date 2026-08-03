/**
 * Sales transaction repository (ax_salesTransactions) — Sprint A4.
 * Also plans related salesperson upserts.
 */

import { doc } from "firebase/firestore";
import { db } from "../../../../firebase/firebaseConfig";
import type { ParsedRow } from "../../../models/parser";
import type { EntityChange } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { salesTxDocId, toAnalyticsDocId } from "../../../utils/docIds";
import { buildSalesBusinessKey } from "../../../utils/salesBusinessKey";
import {
  loadAllDocs,
  setMergeOp,
  shallowChanged,
} from "./analyticsRepository";
import type { BatchOp } from "./batchWriter";
import { importLog } from "./importLogger";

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

function resolveSalesAmount(row: ParsedRow): number | null {
  const quantity =
    typeof row.values.quantity === "number" ? row.values.quantity : null;
  const unitPrice =
    typeof row.values.unitPrice === "number" ? row.values.unitPrice : null;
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
  return amount;
}

function deleteSalesOp(id: string): BatchOp {
  return {
    type: "delete",
    ref: doc(db, ANALYTICS_COLLECTIONS.salesTransactions, id),
  };
}

function businessKeyFromExistingDoc(
  data: Record<string, unknown>
): string {
  if (typeof data._businessKey === "string" && data._businessKey) {
    return data._businessKey;
  }
  return buildSalesBusinessKey({
    invoiceNumber: data.invoiceNumber,
    date: data.date,
    productCode: data.productCode,
    productName: data.productName,
    amount: data.amount,
    quantity: data.quantity,
  });
}

/**
 * Plan sales upserts with stable SHA-256 doc ids (no rowIndex).
 * In-file duplicate business keys are skipped (first row wins).
 * Existing Firestore docs with the same business key are merge-updated on the
 * stable id; any legacy sibling docs (old rowIndex ids) are deleted.
 * Never uses add() — only set(..., { merge: true }) via setMergeOp.
 */
export async function planSalesUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.salesTransactions);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  /** In-memory Map: business key → first rowIndex kept. */
  const seenBusinessKeys = new Map<string, number>();
  /** Existing Firestore docs grouped by business key → doc ids. */
  const existingByBusinessKey = new Map<string, string[]>();
  for (const [docId, data] of existing.entries()) {
    const key = businessKeyFromExistingDoc(data);
    const list = existingByBusinessKey.get(key) || [];
    list.push(docId);
    existingByBusinessKey.set(key, list);
  }
  const deletedIds = new Set<string>();

  for (const row of rows) {
    const invoiceNumber = String(row.values.invoiceNumber ?? "").trim();
    const productCode = String(row.values.productCode ?? "").trim();
    const productName = String(row.values.productName ?? "").trim();
    const date = String(row.values.date ?? "").trim();
    const quantity =
      typeof row.values.quantity === "number" ? row.values.quantity : null;
    const unitPrice =
      typeof row.values.unitPrice === "number" ? row.values.unitPrice : null;
    const amount = resolveSalesAmount(row);

    const businessKey = buildSalesBusinessKey({
      invoiceNumber,
      date,
      productCode,
      productName,
      amount,
      quantity,
    });

    if (seenBusinessKeys.has(businessKey)) {
      importLog("warn", "Skipped duplicate sales row within import", {
        businessKey,
        rowIndex: row.rowIndex,
        firstRowIndex: seenBusinessKeys.get(businessKey),
        invoiceNumber,
        product: productCode || productName,
      });
      changes.push({
        entity: "sales",
        key: businessKey,
        kind: "skip",
      });
      continue;
    }
    seenBusinessKeys.set(businessKey, row.rowIndex);

    const id = await salesTxDocId({
      invoiceNumber,
      date,
      productCode,
      productName,
      amount,
      quantity,
    });

    const data: Record<string, unknown> = {
      invoiceNumber: invoiceNumber || null,
      date: date || null,
      customerCode: String(row.values.customerCode ?? "").trim() || null,
      customerName: String(row.values.customerName ?? "").trim() || null,
      customerType: String(row.values.customerType ?? "").trim() || null,
      customerTypeCode:
        String(row.values.customerTypeCode ?? "").trim() || null,
      category: String(row.values.category ?? "").trim() || null,
      productCode: productCode || null,
      productName: productName || null,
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
      _businessKey: businessKey,
      updatedAt: new Date().toISOString(),
    };

    const siblingIds = (existingByBusinessKey.get(businessKey) || []).filter(
      (sid) => !deletedIds.has(sid)
    );
    const prevOnStable = existing.get(id);
    const prev =
      prevOnStable ||
      (siblingIds.length ? existing.get(siblingIds[0]) : undefined);

    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.salesTransactions, id, data));
      changes.push({ entity: "sales", key: id, kind: "create" });
      existing.set(id, data);
    } else {
      if (!prevOnStable && prev.createdAt) {
        data.createdAt = prev.createdAt;
      }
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
      const migrating = !prevOnStable;
      if (changedFields.length || migrating) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.salesTransactions, id, data));
        changes.push({
          entity: "sales",
          key: id,
          kind: "update",
          changedFields: changedFields.length
            ? changedFields
            : ["_migratedToStableId"],
        });
        existing.set(id, { ...prev, ...data });
      } else {
        changes.push({ entity: "sales", key: id, kind: "skip" });
      }
    }

    // Delete legacy / sibling docs for this business key (not the stable hash id).
    for (const siblingId of siblingIds) {
      if (siblingId === id || deletedIds.has(siblingId)) continue;
      ops.push(deleteSalesOp(siblingId));
      deletedIds.add(siblingId);
      existing.delete(siblingId);
      importLog("info", "Removing duplicate sales doc (legacy or sibling)", {
        keptId: id,
        deletedId: siblingId,
        businessKey,
      });
      changes.push({
        entity: "sales",
        key: siblingId,
        kind: "skip",
      });
    }
    existingByBusinessKey.set(businessKey, [id]);
  }
  return { ops, changes };
}
