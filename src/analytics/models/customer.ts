/**
 * Customer model — Customer Master domain (Sprint A1).
 * Models only. No persistence.
 */

export type AnalyticsCustomer = {
  /** Unique key: Customer Code. */
  customerCode: string;
  customerName: string;
  salespersonCode?: string | null;
  salespersonName?: string | null;
  category?: string | null;
  creditTerms?: string | null;
  brn?: string | null;
  vatNumber?: string | null;
  isActive?: boolean;
};
