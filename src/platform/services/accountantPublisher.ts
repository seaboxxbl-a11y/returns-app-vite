/**
 * Accountant → Platform event publisher (Sprint B5).
 * Maps meaningful accountant actions to platform events. No business calculations.
 * Reuses the B1 Platform Event Dispatcher — does not create a second event system.
 */

import type { AccountantEventType } from "../models/PlatformEvent";
import { publishPlatformEvent } from "./platformEventDispatcher";

export type AccountantPublishInput = {
  eventType: AccountantEventType;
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

export function publishAccountantEvent(input: AccountantPublishInput): void {
  publishPlatformEvent({
    module: "accountant",
    eventType: input.eventType,
    user: input.user,
    entity: input.entity ?? "other",
    entityId: input.entityId,
    customerId: input.customerId ?? null,
    customerName: input.customerName ?? null,
    summary: input.summary,
    payload: input.payload,
    oldValue: input.oldValue,
    newValue: input.newValue,
  });
}

/** After supplier-ledger allocation transaction succeeds. */
export function publishAccountingAllocationPlatformEvents(
  allocations: Array<{
    invoiceId: string;
    paymentId: string;
    amount: number;
  }>,
  user?: string | null
): void {
  const actor = user || "user";

  publishAccountantEvent({
    eventType: "accounting.reconciliation.completed",
    user: actor,
    entity: "other",
    entityId: `alloc-${Date.now().toString(36)}`,
    summary: `Reconciliation completed · ${allocations.length} allocation(s)`,
    payload: {
      allocationCount: allocations.length,
      totalAmount: allocations.reduce((s, a) => s + a.amount, 0),
    },
  });

  for (const alloc of allocations) {
    publishAccountantEvent({
      eventType: "accounting.entry.created",
      user: actor,
      entity: "other",
      entityId: `${alloc.paymentId}_${alloc.invoiceId}`,
      summary: `Accounting entry · payment ${alloc.paymentId} → invoice ${alloc.invoiceId}`,
      payload: {
        invoiceId: alloc.invoiceId,
        paymentId: alloc.paymentId,
        amount: alloc.amount,
      },
      newValue: {
        invoiceId: alloc.invoiceId,
        paymentId: alloc.paymentId,
        amount: alloc.amount,
      },
    });
  }
}

export function publishAccountantReportGenerated(args: {
  format: string;
  fileName?: string | null;
  user?: string | null;
  includeAging?: boolean;
}): void {
  const user = args.user || "user";
  const entityId = args.fileName || `report-${args.format}`;

  publishAccountantEvent({
    eventType: "report.generated",
    user,
    entity: "other",
    entityId,
    summary: `Accountant report generated · ${args.format}`,
    payload: {
      format: args.format,
      fileName: args.fileName ?? null,
    },
  });

  publishAccountantEvent({
    eventType: "export.generated",
    user,
    entity: "other",
    entityId,
    summary: `Accountant export · ${args.format}`,
    payload: {
      format: args.format,
      fileName: args.fileName ?? null,
    },
  });

  if (args.includeAging !== false) {
    publishAccountantEvent({
      eventType: "aging.generated",
      user,
      entity: "other",
      entityId,
      summary: `Aging report included · ${args.format}`,
      payload: {
        format: args.format,
        fileName: args.fileName ?? null,
      },
    });
  }
}

export function publishAccountantArtifactGenerated(args: {
  kind:
    | "statement.generated"
    | "statement.sent"
    | "journal.exported"
    | "trialbalance.generated"
    | "ledger.generated"
    | "aging.generated"
    | "report.generated"
    | "export.generated";
  entityId?: string;
  customerId?: string | null;
  customerName?: string | null;
  user?: string | null;
  format?: string | null;
  fileName?: string | null;
  summary?: string;
}): void {
  publishAccountantEvent({
    eventType: args.kind,
    user: args.user || "user",
    entity: "other",
    entityId: args.entityId || args.fileName || args.kind,
    customerId: args.customerId ?? null,
    customerName: args.customerName ?? null,
    summary: args.summary || args.kind,
    payload: {
      format: args.format ?? null,
      fileName: args.fileName ?? null,
    },
  });
}

export function publishAccountingEntryLifecycle(args: {
  action: "created" | "updated" | "deleted";
  entryId: string;
  customerId?: string | null;
  customerName?: string | null;
  user?: string | null;
  summary?: string;
  payload?: Record<string, string | number | boolean | null>;
}): void {
  const eventType: AccountantEventType =
    args.action === "created"
      ? "accounting.entry.created"
      : args.action === "updated"
        ? "accounting.entry.updated"
        : "accounting.entry.deleted";

  publishAccountantEvent({
    eventType,
    user: args.user || "user",
    entity: "other",
    entityId: args.entryId,
    customerId: args.customerId ?? null,
    customerName: args.customerName ?? null,
    summary: args.summary || `Accounting entry ${args.action} · ${args.entryId}`,
    payload: args.payload,
  });
}

export function publishReconciliationLifecycle(args: {
  stage: "started" | "completed" | "failed";
  reconciliationId: string;
  user?: string | null;
  summary?: string;
  payload?: Record<string, string | number | boolean | null>;
}): void {
  const eventType: AccountantEventType =
    args.stage === "started"
      ? "accounting.reconciliation.started"
      : args.stage === "completed"
        ? "accounting.reconciliation.completed"
        : "accounting.reconciliation.failed";

  publishAccountantEvent({
    eventType,
    user: args.user || "user",
    entity: "other",
    entityId: args.reconciliationId,
    summary:
      args.summary || `Reconciliation ${args.stage} · ${args.reconciliationId}`,
    payload: args.payload,
  });
}
