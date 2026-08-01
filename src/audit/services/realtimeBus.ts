/**
 * Audit realtime bus (Sprint A12).
 * In-memory listeners — ready for future websocket / Firestore stream adapters.
 */

import type {
  AuditEvent,
  AuditRealtimeListener,
  AuditUnsubscribe,
} from "../models/AuditTypes";

const listeners = new Set<AuditRealtimeListener>();

export function subscribeAuditEvents(
  listener: AuditRealtimeListener
): AuditUnsubscribe {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishAuditEvent(event: AuditEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      /* isolate listener failures */
    }
  }
}

export function auditListenerCount(): number {
  return listeners.size;
}
