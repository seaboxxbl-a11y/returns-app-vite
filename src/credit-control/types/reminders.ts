/**
 * Credit Control Reminder Engine types (Sprint 8).
 * Reminder results are live-calculated only — never persisted.
 */

/** Stored per Client Code in cc_customerReminderSettings. */
export type CustomerReminderSettings = {
  /** Same as Firestore document id — Client Code. */
  clientCode: string;
  enabled: boolean;
  /** Days before due date to raise a Due Soon reminder. */
  beforeDueDays: number;
  /** Days before the 60-day overdue milestone. */
  before60Days: number;
  /** Days before the 90-day overdue milestone. */
  before90Days: number;
  createdAt: string | null;
  updatedAt: string | null;
  /** False when using virtual defaults (no Firestore doc). */
  isDefault: boolean;
};

export type ReminderType =
  | "Due Soon"
  | "60 Day Reminder"
  | "90 Day Reminder"
  | "Overdue"
  | "Critical"
  | "Pending Customer"
  | "Current";

/**
 * Reminder priority (1 = highest).
 * 1 Pending Customer … 7 Current
 */
export type ReminderPriority = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Live reminder task — never written to Firestore. */
export type ReminderItem = {
  clientCode: string;
  customerName: string;
  invoiceNumber: string;
  outstandingAmount: number;
  dueDate: string;
  reminderType: ReminderType;
  daysUntilDue: number;
  daysOverdue: number;
  priority: ReminderPriority;
};

export const REMINDER_DEFAULTS = {
  enabled: true,
  beforeDueDays: 7,
  before60Days: 10,
  before90Days: 15,
} as const;

export const REMINDER_DAY_MIN = 0;
export const REMINDER_DAY_MAX = 120;
