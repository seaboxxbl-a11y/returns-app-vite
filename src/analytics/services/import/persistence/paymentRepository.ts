/**
 * Payment repository (ax_payments) — Sprint A4.
 * Unique by Payment Reference, else invoice+date+amount.
 */

import type { ParsedRow } from "../../../models/parser";
import type { EntityChange } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { paymentDocId } from "../../../utils/docIds";
import {
  loadAllDocs,
  setMergeOp,
  shallowChanged,
} from "./analyticsRepository";
import type { BatchOp } from "./batchWriter";

export async function planPaymentUpserts(
  rows: ParsedRow[],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const existing = await loadAllDocs(ANALYTICS_COLLECTIONS.payments);
  const ops: BatchOp[] = [];
  const changes: EntityChange[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    const invoiceNumber = String(row.values.invoiceNumber ?? "").trim();
    const paymentDate = String(row.values.date ?? "").trim();
    const amount = row.values.amount ?? row.values.unitPrice ?? "";
    const reference = String(
      row.values.paymentReference ?? row.values.reference ?? ""
    ).trim();
    // Payments may appear as settled lines — require invoice or reference
    if (!invoiceNumber && !reference) continue;

    const id = paymentDocId(
      reference,
      invoiceNumber,
      paymentDate,
      amount as string | number
    );
    if (seen.has(id)) continue;
    seen.add(id);

    const data: Record<string, unknown> = {
      paymentReference: reference || null,
      invoiceNumber: invoiceNumber || null,
      paymentDate: paymentDate || null,
      amount: typeof amount === "number" ? amount : Number(amount) || null,
      customerCode: String(row.values.customerCode ?? "").trim() || null,
      customerName: String(row.values.customerName ?? "").trim() || null,
      _importJobId: jobId,
      updatedAt: new Date().toISOString(),
    };
    const prev = existing.get(id);
    if (!prev) {
      data.createdAt = new Date().toISOString();
      ops.push(setMergeOp(ANALYTICS_COLLECTIONS.payments, id, data));
      changes.push({ entity: "payment", key: id, kind: "create" });
    } else {
      const changedFields = shallowChanged(prev, data, [
        "paymentReference",
        "invoiceNumber",
        "paymentDate",
        "amount",
        "customerCode",
      ]);
      if (changedFields.length) {
        ops.push(setMergeOp(ANALYTICS_COLLECTIONS.payments, id, data));
        changes.push({
          entity: "payment",
          key: id,
          kind: "update",
          changedFields,
        });
      } else {
        changes.push({ entity: "payment", key: id, kind: "skip" });
      }
    }
  }
  return { ops, changes };
}
