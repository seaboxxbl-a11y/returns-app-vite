/**
 * Invoice repository (ax_invoices) — Sprint A4.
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
  "invoiceNumber",
  "customerCode",
  "customerName",
  "date",
  "dueDate",
  "amount",
  "status",
  "salesperson",
] as const;

export async function planInvoiceUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.invoices);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const invoiceNumber = String(row.values.invoiceNumber ?? "").trim();
    if (!invoiceNumber) continue;
    const id = toAnalyticsDocId(invoiceNumber);
    if (seen.has(id)) continue;
    seen.add(id);

    const data: Record<string, unknown> = {
      invoiceNumber,
      customerCode: String(row.values.customerCode ?? "").trim() || null,
      customerName: String(row.values.customerName ?? "").trim() || null,
      date: row.values.date ?? null,
      dueDate: row.values.dueDate ?? null,
      amount:
        typeof row.values.amount === "number" ? row.values.amount : null,
      status: String(row.values.status ?? "").trim() || null,
      salesperson: String(row.values.salesperson ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.invoices, id, data));
      changes.push({ entity: "invoice", key: invoiceNumber, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [...FIELDS]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.invoices, id, data));
        changes.push({
          entity: "invoice",
          key: invoiceNumber,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "invoice", key: invoiceNumber, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
