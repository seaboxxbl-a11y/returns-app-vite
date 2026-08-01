/**
 * Promise To Pay types (Sprint 11).
 * Stored in cc_paymentPromises. Never modifies invoices.
 */

/** Stored Firestore status. Live display may show Broken when Active + past date. */
export type PaymentPromiseStatus =
  | "Active"
  | "Fulfilled"
  | "Broken"
  | "Cancelled";

/** Live display status (Broken may be computed without writing). */
export type PaymentPromiseDisplayStatus = PaymentPromiseStatus;

export type PaymentPromise = {
  id: string;
  customerCode: string;
  customerName: string;
  invoiceNumbers: string[];
  promiseAmount: number;
  /** ISO date YYYY-MM-DD */
  promiseDate: string;
  contactPerson: string;
  notes: string;
  /** Stored status (never auto-overwritten to Broken). */
  status: PaymentPromiseStatus;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  deleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
};

export type CreatePaymentPromiseInput = {
  customerCode: string;
  customerName: string;
  invoiceNumbers: string[];
  promiseAmount: number;
  promiseDate: string;
  contactPerson: string;
  notes: string;
};

export type UpdatePaymentPromiseInput = {
  invoiceNumbers?: string[];
  promiseAmount?: number;
  promiseDate?: string;
  contactPerson?: string;
  notes?: string;
};

export type PaymentPromiseKpis = {
  outstandingPromiseAmount: number;
  nextPromiseDate: string | null;
  brokenPromiseCount: number;
  activePromiseCount: number;
};

export type PaymentPromiseDashboardStats = {
  promiseTodayCount: number;
  brokenPromiseCount: number;
  upcomingPromiseCount: number;
  totalActivePromiseAmount: number;
};
