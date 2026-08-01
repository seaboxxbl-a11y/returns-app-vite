/**
 * Product model (Sprint A1). Models only.
 */

export type AnalyticsProduct = {
  /** Preferred unique key when available. */
  productCode?: string | null;
  /**
   * Fallback unique key when Product Code is absent.
   * Configured at import time in a later sprint.
   */
  uniqueProductKey?: string | null;
  productName: string;
  brandName?: string | null;
  collectionName?: string | null;
  supplierName?: string | null;
  category?: string | null;
  unitOfMeasure?: string | null;
};
