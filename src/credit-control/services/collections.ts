/**
 * Credit Control — Firestore collection path constants.
 *
 * Business rules (matching hierarchy, Canal vs Relevé vs CC data):
 * see `src/credit-control/ARCHITECTURE.md`.
 *
 * All live paths use the `cc_` prefix to avoid colliding with other app collections.
 *
 * Maps to the three information sources:
 * - Canal de Vente → referenceCustomers (REFERENCE ONLY — never the debtor list)
 * - Relevé de Compte → activeCustomers + invoices (unpaid workspace ONLY)
 * - Matching knowledge → invoiceClientLinks (Level 1–3 rules in ARCHITECTURE.md; no writes yet)
 * - Credit Control operational data → comments, timeline, promises, etc.
 *   (ActiveCustomer only — never Canal-only reference customers)
 *
 * Definitions only. Do NOT write, seed, or migrate documents before Sprint 3 persistence.
 */
export const CREDIT_CONTROL_COLLECTIONS = {
  /** Canal de Vente permanent reference customers. */
  referenceCustomers: "cc_referenceCustomers",
  /** Relevé workspace — customers with unpaid invoices only. */
  activeCustomers: "cc_activeCustomers",
  /** Unpaid invoices from Relevé de Compte (sync engine — Invoice Number unique). */
  invoices: "cc_invoices",
  /** Relevé Compte synchronization history (Sprint 4). */
  importHistory: "cc_importHistory",
  /**
   * Permanent invoice-number → client-code links for the Invoice Matching Engine.
   * Survives Relevé refreshes; never treated as operational comment/timeline data.
   */
  invoiceClientLinks: "cc_invoiceClientLinks",
  /**
   * Temporary placeholders for Relevé invoices with no Canal customer yet.
   * NOT part of the customer master. Never shown in Customer List / Search / Dashboard.
   * Future Canal import may merge these into cc_referenceCustomers (later sprint).
   */
  pendingCustomers: "cc_pendingCustomers",
  /**
   * Per–Client Code reminder preferences (Sprint 8).
   * Document id = Client Code. Never stores live reminder tasks.
   */
  customerReminderSettings: "cc_customerReminderSettings",
  /**
   * Promise To Pay records (Sprint 11).
   * Auto document ids. Soft-delete only. Never modifies invoices.
   */
  paymentPromises: "cc_paymentPromises",
  /**
   * Collection activity timeline / notes (Sprint 10).
   * Auto document ids. Soft-delete only. Never modifies invoices.
   */
  collectionActivities: "cc_collectionActivities",
  /**
   * User saved filter views (Sprint 13). Auto ids. Owner-scoped.
   */
  savedViews: "cc_savedViews",
  /**
   * Favourite customers (Sprint 13). Doc id = ownerUid_ClientCode.
   */
  favouriteCustomers: "cc_favouriteCustomers",
  /** Controller comments (never overwritten by imports). */
  comments: "cc_comments",
  /** Customer activity timeline (never overwritten by imports). */
  timeline: "cc_timeline",
  /** Promises to pay (never overwritten by imports). */
  promises: "cc_promises",
  /** Management requests (never overwritten by imports). */
  managementRequests: "cc_managementRequests",
  /** In-app notifications for controllers. */
  notifications: "cc_notifications",
  /** Watch-list entries. */
  watchLists: "cc_watchLists",
} as const;

export type CreditControlCollectionName =
  (typeof CREDIT_CONTROL_COLLECTIONS)[keyof typeof CREDIT_CONTROL_COLLECTIONS];
