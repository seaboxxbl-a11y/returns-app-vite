/**
 * Credit Control — master data architecture (Sprint 2 / pre–Sprint 3).
 *
 * Full business rules: see `src/credit-control/ARCHITECTURE.md`.
 *
 * Three separate information sources:
 * 1. Canal de Vente → ReferenceCustomer — REFERENCE ONLY (Client Code, Salesperson,
 *    Category, Customer Name, Prenom). Never creates the active debtor list.
 * 2. Relevé de Compte → ActiveCustomer + Invoice — unpaid workspace ONLY.
 * 3. Credit Control data (comments, timeline, promises, etc.) → ActiveCustomer ONLY.
 *    Never attach operational records to Canal-only reference customers.
 *
 * Official matching hierarchy (Sprint 3 engine — do not implement here):
 * LEVEL 1: Invoice Number in both Canal + Relevé → permanent Client Code + Name + Prenom.
 * LEVEL 2: After a trusted link exists, same Name + Prenom may inherit Client Code.
 * LEVEL 3: Otherwise unmatched (Client Code null; Salesperson/Category blank).
 * Never auto-match on Name alone or Prenom alone. Never guess.
 *
 * InvoiceClientLink + optional FKs prepare for matching without inventing behaviour here.
 */

/**
 * Reusable shape for a Credit Control actor.
 * Operational records store userId (+ optional userName) rather than embedding User,
 * so this interface is for typing helpers / future UI — not a Firestore document.
 */
export interface User {
  /** Unique user identifier (auth uid or users collection document id). */
  id: string;
  /** Display name shown in Credit Control UI and audit trails. */
  name: string;
}

/**
 * Canal de Vente — permanent customer REFERENCE database only.
 * Stores Client Code, Salesperson, Category, Customer Name, Prenom.
 * Remains available even when outstanding balance is zero.
 * NEVER creates the active debtor list (that comes from Relevé only).
 * Linked to the workspace later via Invoice Matching (see ARCHITECTURE.md).
 */
export interface ReferenceCustomer {
  /** Firestore document id for this reference record. */
  id: string;
  /** Stable client code from Canal de Vente (e.g. ERP / sales code). Natural business key. */
  clientCode: string;
  /** Primary customer / trading name. */
  customerName: string;
  /** Branch or secondary name (e.g. location / prenom); may be empty. */
  prenom: string;
  /** Assigned salesperson name from Canal de Vente. */
  salesperson: string;
  /** Customer category (e.g. Off Trade, On Trade). */
  category: string;
  /** When this reference record was last updated (ISO string or epoch ms). */
  lastUpdated: string | number | null;
}

/**
 * Relevé de Compte — creates the ACTIVE DEBTOR WORKSPACE.
 * Contains only customers with unpaid invoices.
 * Paid invoices that disappear from the latest statement leave this working list.
 *
 * Relationship to Canal de Vente (matching rules in ARCHITECTURE.md):
 * - referenceCustomerId / clientCode stay null until Level 1 or Level 2 matching succeeds.
 * - Unmatched → Client Code null; do not invent Salesperson/Category on this record.
 * - Do not duplicate salesperson/category here; read from ReferenceCustomer when linked.
 */
export interface ActiveCustomer {
  /** Firestore document id for this active debtor record. */
  id: string;
  /**
   * Client code when known.
   * Null when unmatched (Matching LEVEL 3). Set only via LEVEL 1 invoice match
   * or LEVEL 2 Name+Prenom inheritance after a trusted link exists (ARCHITECTURE.md).
   */
  clientCode: string | null;
  /**
   * FK → ReferenceCustomer.id once matched.
   * Null until Matching LEVEL 1 or LEVEL 2 succeeds. Never invent a link.
   */
  referenceCustomerId: string | null;
  /** Customer name as shown on the statement. */
  customerName: string;
  /** Branch / prenom as shown on the statement; may be empty. */
  prenom: string;
  /** Total outstanding amount across unpaid invoices (currency units as stored). */
  outstandingBalance: number;
  /** Number of unpaid invoices currently attributed to this customer. */
  invoiceCount: number;
  /** Age in days of the oldest unpaid invoice (0 if none). */
  oldestInvoiceDays: number;
  /** When the latest Relevé import that touched this record ran. */
  lastImportDate: string | number | null;
}

/**
 * Unpaid / historical invoice from Relevé de Compte synchronization (Sprint 4).
 *
 * Invoice Number is the unique business key (Firestore doc id = safe invoice number).
 * Settled invoices are retained for history — never deleted.
 */
export type InvoiceStatus = "Outstanding" | "Settled" | "Pending Customer";

export interface Invoice {
  /** Firestore document id (= safe invoice number). */
  id: string;
  /** Unique invoice number. */
  invoiceNumber: string;
  /** Client code when known; null for pending-customer invoices. */
  clientCode: string | null;
  /** Customer name from Relevé. */
  customerName: string;
  /** Outstanding / statement amount. */
  amount: number;
  /** Document type / Cat. from Relevé. */
  documentType: string;
  /** Invoice issue date. */
  invoiceDate: string | number | null;
  /** Invoice due date. */
  dueDate: string | number | null;
  /** Outstanding | Settled | Pending Customer — only these three. */
  status: InvoiceStatus;
  /** When the invoice record was first created. */
  createdDate: string | number | null;
  /** When the invoice record was last touched by sync. */
  lastUpdated: string | number | null;
  /** When this invoice was last included in a successful Relevé sync. */
  lastImportedAt: string | number | null;
  /** Sync batch that last created or changed this row. */
  importBatchId: string | null;

  /**
   * Legacy Sprint 3 fields (optional) — kept so older readers do not break.
   * Sync engine does not require them.
   */
  customerId?: string;
  customerReference?: string;
  matchedClientCode?: string | null;
  outstandingAmount?: number;
  daysOverdue?: number;
  importDate?: string | number | null;
}

/** One Relevé Compte synchronization history entry (cc_importHistory). */
export interface ReleveImportHistoryEntry {
  id: string;
  /** Unique batch id (e.g. 20260730-154512). */
  importBatchId: string;
  /** ISO import timestamp. */
  importTimestamp: string;
  importedBy: string;
  fileName: string;
  rowsRead: number;
  automaticMatches: number;
  manualMatches: number;
  pendingCustomersCreated: number;
  invoicesCreated: number;
  invoicesSkipped: number;
  invoicesSettled: number;
  invoicesReopened: number;
  durationMs: number;
  /** Success | Failed */
  importStatus: "Success" | "Failed";
  success: boolean;
}

/**
 * Permanent invoice-number → client-code mapping for the Invoice Matching Engine.
 *
 * LEVEL 1 (highest confidence): same Invoice Number in Canal + Relevé establishes
 * trusted Client Code + Customer Name + Prenom (see ARCHITECTURE.md).
 * LEVEL 2: after that trust exists, same Name + Prenom may inherit Client Code.
 * LEVEL 3: no link — leave unmatched; never guess from Name or Prenom alone.
 *
 * Survives Relevé refreshes. Never overwritten by Canal/Relevé row sync.
 * Matching behaviour is Sprint 3 — not implemented in this module yet.
 */
export interface InvoiceClientLink {
  /** Firestore document id for this link record. */
  id: string;
  /** Invoice number that established or confirms the Client Code relationship. */
  invoiceNumber: string;
  /** Resolved Canal de Vente client code. */
  clientCode: string;
  /** FK → ReferenceCustomer.id when the reference row exists. */
  referenceCustomerId: string | null;
  /** Customer name context used when the link was created (aids Name+Prenom follow-on). */
  customerName: string;
  /** Prenom / branch context used when the link was created. */
  prenom: string;
  /** How the link was established (values refined in Sprint 3 — store as string for now). */
  linkSource: "manual" | "import" | "inferred" | "other";
  /** When this link was first created. */
  createdDate: string | number | null;
  /** When this link was last confirmed or updated. */
  lastUpdated: string | number | null;
}

/**
 * Temporary placeholder for a customer not yet in Canal de Vente (Sprint 3.5.1).
 *
 * ONE document per customer name — not one per invoice.
 * Invoices live in `invoices[]` so a future Canal merge attaches all of them at once.
 *
 * NOT an ActiveCustomer. NOT a ReferenceCustomer.
 * Must NEVER appear in Customer List / Search / Dashboard / Statistics.
 * Canal de Vente remains the only master source of Client Code, Salesperson, Category, etc.
 */
export type PendingCustomerStatus = "pending" | "completed" | "merged";

/** One Relevé invoice stored under a pending customer. */
export interface PendingCustomerInvoice {
  invoiceNumber: string;
  documentType: string;
  dueDate: string;
  amount: number;
  importDate: string;
}

export interface PendingCustomer {
  /** Firestore document id in cc_pendingCustomers. */
  id: string;
  /** Customer name (Nom) from Relevé exactly — never invented. Natural identity key. */
  customerName: string;
  /** Workflow status. */
  status: PendingCustomerStatus;
  /** Always Relevé Compte for records created from statement import. */
  referenceSource: "Relevé Compte";
  /** Why this placeholder exists. */
  pendingReason: "Missing from Canal de Vente";
  /** When this pending customer was first created (ISO). */
  createdDate: string;
  /** When invoices were last appended / updated (ISO). */
  lastUpdated: string;
  /** All unmatched Relevé invoices for this customer. */
  invoices: PendingCustomerInvoice[];
  /**
   * Intentionally null — never invent master data.
   * Populated only when a future Canal merge completes.
   */
  clientCode: null;
  salesperson: null;
  category: null;
  /** FK → ReferenceCustomer.id after future Canal merge (null while pending). */
  mergedReferenceCustomerId: string | null;
  /** When status moved to completed/merged (null while pending). */
  mergedAt: string | null;
}

/**
 * Free-text note written by Credit Controllers.
 * Must never be overwritten by Canal / Relevé imports.
 */
export interface Comment {
  /** Firestore document id for this comment. */
  id: string;
  /**
   * FK → ActiveCustomer.id ONLY.
   * Operational Credit Control data must never attach to Canal-only ReferenceCustomer rows.
   */
  customerId: string;
  /** User who wrote the comment (auth / users id). */
  userId: string;
  /** Denormalised display name of the author at write time (avoids joining users). */
  userName: string;
  /** Comment body text. */
  text: string;
  /** When the comment was created. */
  createdDate: string | number | null;
}

/** Supported timeline event kinds (extend in later sprints; do not invent UI yet). */
export type TimelineEventType =
  | "comment"
  | "promise"
  | "management_request"
  | "import"
  | "status_change"
  | "match"
  | "other";

/**
 * Audit / activity timeline entry for a customer.
 * Must never be overwritten by imports.
 */
export interface TimelineEntry {
  /** Firestore document id for this timeline entry. */
  id: string;
  /**
   * FK → ActiveCustomer.id ONLY (same rule as Comment — never Canal-only reference ids).
   */
  customerId: string;
  /** Category of the event for filtering and display. */
  eventType: TimelineEventType;
  /** Human-readable description of what happened. */
  description: string;
  /** User who triggered or recorded the event. */
  userId: string;
  /** Denormalised display name of the user at write time. */
  userName: string;
  /** When the event occurred / was recorded. */
  date: string | number | null;
}

/** Promise-to-pay lifecycle status (values may be refined in later sprints). */
export type PromiseToPayStatus = "open" | "kept" | "broken" | "cancelled";

/**
 * Customer promise to pay a stated amount by a date.
 * Credit Control operational data — never overwritten by imports.
 */
export interface PromiseToPay {
  /** Firestore document id for this promise. */
  id: string;
  /** FK → ActiveCustomer.id ONLY (never Canal-only ReferenceCustomer). */
  customerId: string;
  /** Amount the customer promised to pay. */
  amount: number;
  /** Date by which payment was promised. */
  promiseDate: string | number | null;
  /** Current status of the promise. */
  status: PromiseToPayStatus;
  /** Free-text notes about the promise. */
  notes: string;
  /** User id of the controller who created the promise. */
  createdBy: string;
  /** When the promise record was created. */
  createdDate: string | number | null;
}

/** Management request kinds (extend carefully in later sprints). */
export type ManagementRequestType =
  | "credit_hold"
  | "release"
  | "write_off"
  | "escalation"
  | "other";

/** Management request workflow status. */
export type ManagementRequestStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "cancelled";

/**
 * Request raised to / tracked for management regarding a customer.
 * Credit Control operational data — never overwritten by imports.
 */
export interface ManagementRequest {
  /** Firestore document id for this request. */
  id: string;
  /** FK → ActiveCustomer.id ONLY (never Canal-only ReferenceCustomer). */
  customerId: string;
  /** Type of management action requested. */
  requestType: ManagementRequestType;
  /** User id of the person who raised the request. */
  requestedBy: string;
  /** When the request was raised. */
  requestedDate: string | number | null;
  /** Current workflow status. */
  status: ManagementRequestStatus;
  /** User id of the person who completed the request (null while open). */
  completedBy: string | null;
  /** When the request was completed (null while open). */
  completedDate: string | number | null;
}

/**
 * In-app notification for Credit Controllers (architecture stub).
 * Behaviour and delivery channels are later sprints.
 */
export interface Notification {
  /** Firestore document id for this notification. */
  id: string;
  /** Recipient user id. */
  userId: string;
  /**
   * Related ActiveCustomer.id when applicable; null for system-wide notices.
   * Never a Canal-only ReferenceCustomer id.
   */
  customerId: string | null;
  /** Short notification title. */
  title: string;
  /** Notification body. */
  body: string;
  /** Whether the recipient has read the notification. */
  read: boolean;
  /** When the notification was created. */
  createdDate: string | number | null;
}

/**
 * Watch-list membership (architecture stub).
 * Controllers flag customers for closer follow-up; never overwritten by imports.
 */
export interface WatchListEntry {
  /** Firestore document id for this watch-list entry. */
  id: string;
  /** FK → ActiveCustomer.id ONLY (never Canal-only ReferenceCustomer). */
  customerId: string;
  /** User who added the customer to the watch list. */
  addedBy: string;
  /** Optional reason for watching. */
  reason: string;
  /** When the customer was added to the watch list. */
  createdDate: string | number | null;
}

/** Reminder Engine types (Sprint 8) — results are live-only, never persisted. */
export type {
  CustomerReminderSettings,
  ReminderItem,
  ReminderPriority,
  ReminderType,
} from "./reminders";
export {
  REMINDER_DAY_MAX,
  REMINDER_DAY_MIN,
  REMINDER_DEFAULTS,
} from "./reminders";

export type {
  CollectionActivity,
  CollectionActivityFilters,
  CollectionActivityType,
} from "./collectionActivities";
export {
  ACTIVITY_TYPE_ICON,
  CONTACT_ACTIVITY_TYPES,
  MANUAL_ACTIVITY_TYPES,
  SYSTEM_ACTIVITY_TYPES,
} from "./collectionActivities";

export type {
  CreatePaymentPromiseInput,
  PaymentPromise,
  PaymentPromiseDashboardStats,
  PaymentPromiseDisplayStatus,
  PaymentPromiseKpis,
  PaymentPromiseStatus,
  UpdatePaymentPromiseInput,
} from "./paymentPromises";
