/**
 * Formats mapped notification fields for display (Sprint C1).
 * No business calculations.
 */

import type { PlatformEvent } from "../../platform/models/PlatformEvent";
import type { MappedNotificationSpec } from "./eventNotificationMapper";

export type FormattedNotificationCopy = {
  title: string;
  description: string;
  icon: string;
  timestamp: string;
  relatedCustomer: string | null;
  relatedInvoice: string | null;
  relatedModule: string;
  priority: MappedNotificationSpec["priority"];
  type: MappedNotificationSpec["type"];
};

/**
 * Build display copy from a mapped spec + platform event.
 */
export function formatNotificationCopy(
  spec: MappedNotificationSpec,
  event: PlatformEvent
): FormattedNotificationCopy {
  const relatedCustomer =
    spec.customerName ||
    spec.customerId ||
    null;
  const relatedInvoice = spec.invoiceId;

  const parts = [
    event.summary || spec.defaultBody,
    relatedCustomer ? `Customer: ${relatedCustomer}` : null,
    relatedInvoice ? `Invoice: ${relatedInvoice}` : null,
    event.user ? `by ${event.user}` : null,
  ].filter(Boolean);

  return {
    title: spec.defaultTitle,
    description: parts.join(" · ") || spec.defaultBody,
    icon: spec.icon,
    timestamp: event.timestamp || new Date().toISOString(),
    relatedCustomer,
    relatedInvoice,
    relatedModule: spec.source,
    priority: spec.priority,
    type: spec.type,
  };
}
