/**
 * Supplier repository (ax_suppliers) — Sprint A4.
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

export async function planSupplierUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.suppliers);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const name = String(row.values.supplierName ?? "").trim();
    if (!name) continue;
    const id = toAnalyticsDocId(name);
    if (seen.has(id)) continue;
    seen.add(id);

    const data: Record<string, unknown> = {
      supplierName: name,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.suppliers, id, data));
      changes.push({ entity: "supplier", key: name, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, ["supplierName"]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.suppliers, id, data));
        changes.push({
          entity: "supplier",
          key: name,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "supplier", key: name, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
