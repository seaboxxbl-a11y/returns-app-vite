/**
 * Invoice model — Relevé de Compte financial domain (Sprint A1).
 */

import type { IsoDateString, MoneyAmount } from "../types";

export type AnalyticsInvoiceStatus =
  | "Outstanding"
  | "Settled"
  | "CreditNote"
  | "Other";

export type AnalyticsInvoice = {
  /** Unique key: Invoice Number. */
  invoiceNumber: string;
  customerCode: string;
  customerName?: string | null;
  invoiceDate?: IsoDateString | null;
  dueDate?: IsoDateString | null;
  documentType?: string | null;
  amount: MoneyAmount;
  outstandingAmount?: MoneyAmount | null;
  status?: AnalyticsInvoiceStatus | null;
};
