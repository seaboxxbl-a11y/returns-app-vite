/**
 * Payment model — Relevé de Compte (Sprint A1).
 */

import type { IsoDateString, MoneyAmount } from "../types";

export type AnalyticsPayment = {
  paymentId?: string | null;
  paymentDate: IsoDateString;
  customerCode: string;
  invoiceNumber?: string | null;
  amount: MoneyAmount;
  paymentMethod?: string | null;
  reference?: string | null;
};
