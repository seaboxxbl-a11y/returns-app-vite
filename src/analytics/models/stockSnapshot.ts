/**
 * Stock Snapshot model — Live Stock domain (Sprint A1).
 */

import type { IsoDateTimeString, Quantity } from "../types";

export type AnalyticsStockSnapshot = {
  snapshotId?: string | null;
  /** When the snapshot was taken. */
  capturedAt: IsoDateTimeString;
  warehouseCode: string;
  productCode?: string | null;
  uniqueProductKey?: string | null;
  productName?: string | null;
  quantityOnHand: Quantity;
  quantityAvailable?: Quantity | null;
  quantityReserved?: Quantity | null;
};
