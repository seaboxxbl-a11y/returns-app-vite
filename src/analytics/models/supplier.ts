/**
 * Supplier model (Sprint A1). Models only.
 */

export type AnalyticsSupplier = {
  /** Unique key: Supplier Name. */
  supplierName: string;
  supplierCode?: string | null;
  isActive?: boolean;
};
