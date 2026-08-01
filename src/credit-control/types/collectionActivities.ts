/**
 * Collection activity timeline types (Sprint 10).
 * Stored in cc_collectionActivities. Never modifies invoices.
 */

/** Canonical activity types (system + manual). */
export type CollectionActivityType =
  | "Manual Note"
  | "Phone Call"
  | "Email Sent"
  | "Reminder Sent"
  | "Promise To Pay"
  | "Broken Promise"
  | "Payment Received"
  | "Payment Discussion"
  | "Meeting"
  | "Other"
  | "Pending Customer Created"
  | "Pending Customer Resolved"
  | "Imported"
  | "System Event"
  | "Reminder Threshold Reached";

/** Manual form options (accountant-created). */
export const MANUAL_ACTIVITY_TYPES: CollectionActivityType[] = [
  "Phone Call",
  "Manual Note",
  "Reminder Sent",
  "Email Sent",
  "Payment Discussion",
  "Meeting",
  "Other",
  "Promise To Pay",
  "Broken Promise",
  "Payment Received",
];

/** Types treated as “contact” for Workbench Last Contact Date. */
export const CONTACT_ACTIVITY_TYPES: ReadonlySet<CollectionActivityType> =
  new Set([
    "Phone Call",
    "Email Sent",
    "Meeting",
    "Payment Discussion",
    "Manual Note",
    "Reminder Sent",
  ]);

export const SYSTEM_ACTIVITY_TYPES: ReadonlySet<CollectionActivityType> =
  new Set([
    "Pending Customer Created",
    "Pending Customer Resolved",
    "Imported",
    "System Event",
    "Reminder Threshold Reached",
  ]);

export type CollectionActivity = {
  activityId: string;
  clientCode: string;
  invoiceNumber: string | null;
  activityType: CollectionActivityType;
  createdAt: string;
  createdBy: string;
  note: string;
  metadata: Record<string, unknown>;
  /** false for system-generated events. */
  isSystem: boolean;
  updatedAt: string | null;
  deleted: boolean;
  deletedAt: string | null;
  deletedBy: string | null;
};

export type CollectionActivityFilters = {
  search: string;
  activityType: "" | CollectionActivityType;
  invoiceNumber: string;
  user: string;
  dateFrom: string;
  dateTo: string;
};

export const ACTIVITY_TYPE_ICON: Record<CollectionActivityType, string> = {
  "Manual Note": "📝",
  "Phone Call": "📞",
  "Email Sent": "✉️",
  "Reminder Sent": "🔔",
  "Promise To Pay": "🤝",
  "Broken Promise": "⚠️",
  "Payment Received": "💰",
  "Payment Discussion": "💬",
  Meeting: "🗓️",
  Other: "📌",
  "Pending Customer Created": "⚫",
  "Pending Customer Resolved": "✅",
  Imported: "📥",
  "System Event": "⚙️",
  "Reminder Threshold Reached": "⏰",
};
