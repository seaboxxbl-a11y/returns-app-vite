export type ResolvedDateRange = {
  dateFrom: string | null;
  dateTo: string | null;
  label: string;
  preset?: string | null;
};

export type ResolvedFilter = {
  date?: ResolvedDateRange | null;
  customers?: string[];
  suppliers?: string[];
  brands?: string[];
  categories?: string[];
  salespersons?: string[];
  warehouses?: string[];
  products?: string[];
  countries?: string[];
  regions?: string[];
  invoicePrefix?: string | null;
  invoiceNumber?: string | null;
  minAmount?: number | null;
  maxAmount?: number | null;
  searchText?: string | null;
  /** Intent-only — V/R signing remains in Query Engine. */
  focusCreditNotes?: boolean;
  focusInvoices?: boolean;
  focusPayments?: boolean;
  focusStock?: boolean;
};
