/**
 * Warehouse model — Live Stock domain (Sprint A1).
 * Goodlands, MFD, and future sites.
 */

export type AnalyticsWarehouseCode = "GOODLANDS" | "MFD" | (string & {});

export type AnalyticsWarehouse = {
  warehouseCode: AnalyticsWarehouseCode;
  warehouseName: string;
  isActive?: boolean;
};
