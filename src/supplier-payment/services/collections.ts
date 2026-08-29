/**
 * Supplier Payment — Firestore collection path constants.
 *
 * Prefixed `sp_` — isolated from ops `payments`, prototype `supplierLedger*`,
 * and Analytics `ax_*` collections.
 */
export const SUPPLIER_PAYMENT_COLLECTIONS = {
  suppliers: "sp_suppliers",
  invoices: "sp_invoices",
  adjustments: "sp_adjustments",
  payments: "sp_payments",
  allocations: "sp_allocations",
  documents: "sp_documents",
  sequences: "sp_sequences",
} as const;

export type SupplierPaymentCollectionName =
  (typeof SUPPLIER_PAYMENT_COLLECTIONS)[keyof typeof SUPPLIER_PAYMENT_COLLECTIONS];
