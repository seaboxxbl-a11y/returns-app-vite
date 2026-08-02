/**
 * Product repository (ax_products) — Sprint A4.
 */

import type { ParsedRow } from "../../../models/parser";
import type { EntityChange } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { toAnalyticsDocId } from "../../../utils/docIds";
import {
  loadAllDocs,
  setMergeOp,
  shallowChanged,
} from "./analyticsRepository";
import type { BatchOp } from "./batchWriter";

const FIELDS = [
  "productCode",
  "productName",
  "brand",
  "collection",
  "supplierName",
  "productGroup",
] as const;

export function productKeyFromRow(row: ParsedRow): string | null {
  const code = String(row.values.productCode ?? "").trim();
  if (code) return code;
  const name = String(row.values.productName ?? "").trim();
  return name || null;
}

export async function planProductUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.products);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const key = productKeyFromRow(row);
    if (!key) continue;
    const id = toAnalyticsDocId(key);
    if (seen.has(id)) continue;
    seen.add(id);

    const data: Record<string, unknown> = {
      productCode: String(row.values.productCode ?? "").trim() || null,
      productName: String(row.values.productName ?? "").trim() || null,
      brand: String(row.values.brand ?? "").trim() || null,
      collection: String(row.values.collection ?? "").trim() || null,
      supplierName: String(row.values.supplierName ?? "").trim() || null,
      // Rayon
      productGroup: String(row.values.productGroup ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.products, id, data));
      changes.push({ entity: "product", key, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [...FIELDS]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.products, id, data));
        changes.push({
          entity: "product",
          key,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "product", key, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
