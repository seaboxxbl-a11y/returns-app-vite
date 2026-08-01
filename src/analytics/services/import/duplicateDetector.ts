/**
 * Duplicate detector — architecture stub (Sprint A2).
 * Strategy interfaces only; no detection execution.
 */

import type {
  AnalyticsDuplicateKeyStrategy,
  AnalyticsDuplicateResult,
} from "../../models/import";

/** Declared duplicate key strategies for future pipeline use. */
export const DUPLICATE_KEY_STRATEGIES: AnalyticsDuplicateKeyStrategy[] = [
  {
    entity: "customer",
    fields: ["customerCode"],
    description: "Customer unique key = Customer Code",
  },
  {
    entity: "invoice",
    fields: ["invoiceNumber"],
    description: "Invoice unique key = Invoice Number",
  },
  {
    entity: "product",
    fields: ["productCode"],
    description: "Product unique key = Product Code",
  },
  {
    entity: "supplier",
    fields: ["supplierName"],
    description: "Supplier unique key = Supplier Name",
  },
  {
    entity: "payment",
    fields: ["invoiceNumber", "paymentDate", "amount"],
    description: "Payment unique key = Invoice Number + Payment Date + Amount",
  },
  {
    entity: "stock",
    fields: ["productCode", "snapshotDate"],
    description: "Stock unique key = Product Code + Snapshot Date",
  },
];

/**
 * Detect duplicates among rows.
 * Placeholder — always returns no matches until import execution exists.
 */
export function detectDuplicates(
  _rows: Record<string, unknown>[] = [],
  _strategies: AnalyticsDuplicateKeyStrategy[] = DUPLICATE_KEY_STRATEGIES
): AnalyticsDuplicateResult {
  return {
    hasDuplicates: false,
    matchCount: 0,
    matches: [],
  };
}
