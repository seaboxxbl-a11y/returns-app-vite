/**
 * Platform event model (Sprint B1).
 * Loose coupling between business modules and platform services.
 */

export type PlatformModuleId =
  | "creditControl"
  | "payments"
  | "deliveries"
  | "returns"
  | "accountant"
  | "analytics"
  | "platform";

export type CreditControlEventType =
  | "invoice.created"
  | "invoice.edited"
  | "invoice.overdue"
  | "invoice.paid"
  | "invoice.partial_payment"
  | "invoice.credit_note"
  | "reminder.sent"
  | "reminder.created"
  | "legal.notice.sent"
  | "customer.blocked"
  | "customer.unblocked"
  | "customer.note.created"
  | "customer.note.updated"
  | "promise.created"
  | "promise.updated"
  | "promise.broken"
  | "promise.fulfilled"
  | "payment.allocated"
  | "pickup.created"
  | "shipment.released"
  | "import.completed"
  | "import.failed"
  | "sync.completed";

/** Payments module events (Sprint B2). */
export type PaymentEventType =
  | "payment.created"
  | "payment.updated"
  | "payment.deleted"
  | "payment.cash"
  | "payment.bank_transfer"
  | "cheque.received"
  | "cheque.cleared"
  | "cheque.rejected"
  | "payment.partial"
  | "payment.full"
  | "payment.overpayment"
  | "payment.refund"
  | "payment.credit_allocation"
  | "receipt.generated"
  | "receipt.cancelled"
  | "promise.fulfilled";

/** Deliveries module events (Sprint B3). */
export type DeliveryEventType =
  | "delivery.created"
  | "delivery.updated"
  | "delivery.deleted"
  | "delivery.assigned"
  | "delivery.unassigned"
  | "delivery.started"
  | "delivery.completed"
  | "delivery.failed"
  | "delivery.cancelled"
  | "delivery.signature.store"
  | "delivery.signature.customer"
  | "delivery.pdf.generated"
  | "delivery.synced"
  | "driver.assigned"
  | "driver.changed"
  | "driver.removed";

/** Returns module events (Sprint B4). */
export type ReturnEventType =
  | "return.created"
  | "return.updated"
  | "return.deleted"
  | "return.assigned"
  | "return.unassigned"
  | "return.started"
  | "return.completed"
  | "return.cancelled"
  | "return.failed"
  | "return.signature"
  | "return.photo.uploaded"
  | "return.pdf.generated"
  | "return.synced"
  | "driver.assigned"
  | "driver.changed"
  | "driver.removed";

/** Accountant module events (Sprint B5). */
export type AccountantEventType =
  | "accounting.entry.created"
  | "accounting.entry.updated"
  | "accounting.entry.deleted"
  | "accounting.reconciliation.started"
  | "accounting.reconciliation.completed"
  | "accounting.reconciliation.failed"
  | "statement.generated"
  | "statement.sent"
  | "journal.exported"
  | "trialbalance.generated"
  | "ledger.generated"
  | "aging.generated"
  | "report.generated"
  | "export.generated";

export type PlatformEvent = {
  id: string;
  module: PlatformModuleId;
  eventType: string;
  timestamp: string;
  user?: string;
  entity?: string;
  entityId?: string;
  customerId?: string | null;
  customerName?: string | null;
  summary?: string;
  payload?: Record<string, string | number | boolean | null>;
  oldValue?: unknown;
  newValue?: unknown;
};

export type PlatformEventHandler = (event: PlatformEvent) => void | Promise<void>;
