/**
 * Seed notifications via workflow simulation (Sprint A13).
 */

import type { ModuleEvent } from "../models/NotificationTypes";

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

export function buildSeedModuleEvents(): ModuleEvent[] {
  return [
    {
      source: "authentication",
      eventType: "auth.login",
      timestamp: hoursAgo(1),
      user: "admin@seaboxx.mu",
      message: "Admin signed in",
    },
    {
      source: "payments",
      eventType: "payment.created",
      timestamp: hoursAgo(2),
      user: "finance@seaboxx.mu",
      entity: "payment",
      entityId: "PAY-9001",
      payload: { amount: 125000 },
      message: "Payment PAY-9001 recorded",
    },
    {
      source: "creditControl",
      eventType: "invoice.overdue",
      timestamp: hoursAgo(3),
      user: "credit@seaboxx.mu",
      entity: "invoice",
      entityId: "V300101",
      payload: { daysOverdue: 12 },
      message: "Invoice V300101 overdue",
    },
    {
      source: "deliveries",
      eventType: "delivery.assigned",
      timestamp: hoursAgo(4),
      user: "ops@seaboxx.mu",
      entity: "delivery",
      entityId: "DEL-4401",
      payload: { driver: "Jean Pierre" },
    },
    {
      source: "returns",
      eventType: "return.created",
      timestamp: hoursAgo(5),
      user: "warehouse@seaboxx.mu",
      entity: "return",
      entityId: "RET-1201",
    },
    {
      source: "accountant",
      eventType: "payment.approved",
      timestamp: hoursAgo(6),
      user: "accountant@seaboxx.mu",
      entity: "payment",
      entityId: "PAY-9002",
    },
    {
      source: "exports",
      eventType: "export.completed",
      timestamp: hoursAgo(8),
      user: "analyst@seaboxx.mu",
      entity: "export",
      entityId: "exp-pdf-001",
      payload: { format: "pdf" },
    },
    {
      source: "reports",
      eventType: "report.run",
      timestamp: hoursAgo(9),
      user: "analyst@seaboxx.mu",
      entity: "report",
      entityId: "monthly-sales",
    },
    {
      source: "analytics",
      eventType: "dashboard.viewed",
      timestamp: hoursAgo(10),
      user: "analyst@seaboxx.mu",
      entity: "dashboard",
      entityId: "executive",
    },
    {
      source: "auditTrail",
      eventType: "audit.critical",
      timestamp: hoursAgo(12),
      user: "system",
      entity: "audit",
      entityId: "aud-critical-1",
      message: "Critical audit flagged",
    },
  ];
}
