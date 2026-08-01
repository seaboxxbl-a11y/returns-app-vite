/**
 * Stock snapshot repository (ax_stockSnapshots) — Sprint A4.
 * Unique by Date + Warehouse + Product.
 */

import type { ParsedRow } from "../../../models/parser";
import type { EntityChange } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { stockSnapshotDocId } from "../../../utils/docIds";
import { productKeyFromRow } from "./productRepository";
import {
  loadAllDocs,
  setMergeOp,
  shallowChanged,
} from "./analyticsRepository";
import type { BatchOp } from "./batchWriter";

export async function planStockUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.stockSnapshots);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const productKey = productKeyFromRow(row);
    if (!productKey) continue;
    const date =
      String(row.values.date ?? "").trim() ||
      new Date().toISOString().slice(0, 10);
    const warehouse =
      String(row.values.warehouse ?? "").trim() || "GOODLANDS";
    const id = stockSnapshotDocId(date, warehouse, productKey);
    if (seen.has(id)) continue;
    seen.add(id);

    const qty = row.values.stockQty ?? row.values.quantity ?? null;
    const data: Record<string, unknown> = {
      snapshotDate: date,
      warehouseCode: warehouse,
      productCode: String(row.values.productCode ?? "").trim() || null,
      productName: String(row.values.productName ?? "").trim() || null,
      quantityOnHand: typeof qty === "number" ? qty : Number(qty) || 0,
      brand: String(row.values.brand ?? "").trim() || null,
      collection: String(row.values.collection ?? "").trim() || null,
      supplierName: String(row.values.supplierName ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.stockSnapshots, id, data));
      changes.push({ entity: "stock", key: id, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [
        "quantityOnHand",
        "productName",
        "brand",
        "collection",
        "supplierName",
      ]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.stockSnapshots, id, data));
        changes.push({
          entity: "stock",
          key: id,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "stock", key: id, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
