/**
 * Sales Transaction model — Journal de Vente (Sprint A1).
 */

import type { IsoDateString, MoneyAmount, Quantity } from "../types";

export type AnalyticsSalesTransaction = {
  /** Optional document / line identity for future incremental upserts. */
  transactionId?: string | null;
  transactionDate: IsoDateString;
  invoiceNumber?: string | null;
  customerCode: string;
  customerName?: string | null;
  productCode?: string | null;
  uniqueProductKey?: string | null;
  productName?: string | null;
  quantity: Quantity;
  unitPrice?: MoneyAmount | null;
  lineAmount: MoneyAmount;
  salespersonCode?: string | null;
  salespersonName?: string | null;
  brandName?: string | null;
  collectionName?: string | null;
  warehouseCode?: string | null;
};
