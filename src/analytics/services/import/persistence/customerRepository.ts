/**
 * Customer repository (ax_customers) — Sprint A4.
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
  "customerCode",
  "customerName",
  "salesperson",
  "category",
  "customerType",
  "creditTerms",
] as const;

export async function planCustomerUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.customers);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const code = String(row.values.customerCode ?? "").trim();
    if (!code) continue;
    const id = toAnalyticsDocId(code);
    if (seen.has(id)) continue;
    seen.add(id);

    const data: Record<string, unknown> = {
      customerCode: code,
      customerName: String(row.values.customerName ?? "").trim() || null,
      salesperson: String(row.values.salesperson ?? "").trim() || null,
      // Canal / sales channel when present on Journal or Customer Master
      category: String(row.values.category ?? "").trim() || null,
      customerType: String(row.values.customerType ?? "").trim() || null,
      creditTerms: String(row.values.creditTerms ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };

    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.customers, id, data));
      changes.push({ entity: "customer", key: code, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [...FIELDS]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.customers, id, data));
        changes.push({
          entity: "customer",
          key: code,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "customer", key: code, kind: "skip" });
      }
    }
  }

  return { ops, changes };
}
