/**
 * Seaboxx Analytics Firestore collection paths (Sprint A4).
 * Prefixed `ax_` — completely isolated from Credit Control `cc_*`.
 */

export const ANALYTICS_COLLECTIONS = {
  customers: "ax_customers",
  suppliers: "ax_suppliers",
  products: "ax_products",
  invoices: "ax_invoices",
  payments: "ax_payments",
  salesTransactions: "ax_salesTransactions",
  stockSnapshots: "ax_stockSnapshots",
  salespersons: "ax_salespersons",
  importHistory: "ax_importHistory",
  importJobs: "ax_importJobs",
} as const;

export type AnalyticsCollectionName =
  (typeof ANALYTICS_COLLECTIONS)[keyof typeof ANALYTICS_COLLECTIONS];
