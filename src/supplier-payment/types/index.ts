/**
 * Supplier Payment domain types.
 */

export * from "./supplier";
export * from "./invoice";
export * from "./adjustment";
export * from "./transaction";
export * from "./payment";
export * from "./remittance";
export * from "./statement";

/** Derived from allocated payment totals vs invoice amount (future phases). */
export type SupplierInvoicePaymentStatus = "NOT_PAID" | "PARTIALLY_PAID" | "PAID";

/** Document sub-views inside the Documents section. */
export type SupplierPaymentDocumentTab = "remittance" | "statement";
