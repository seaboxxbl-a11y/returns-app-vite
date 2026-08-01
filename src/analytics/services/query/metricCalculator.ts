/**
 * Metric calculator — uses signed fact rows (Sprint A5).
 * Credit-note signs already applied by creditNoteEngine.
 */

import type { AnalyticsFactRow, AnalyticsMetricId } from "./queryTypes";

export type MetricAccumulator = {
  grossRevenue: number;
  creditNotes: number;
  netRevenue: number;
  margin: number;
  quantity: number;
  cases: number;
  bottles: number;
  tickets: number;
  clients: Set<string>;
  invoices: Set<string>;
  outstanding: number;
  payments: number;
  stock: number;
  inventoryValue: number;
};

export function createAccumulator(): MetricAccumulator {
  return {
    grossRevenue: 0,
    creditNotes: 0,
    netRevenue: 0,
    margin: 0,
    quantity: 0,
    cases: 0,
    bottles: 0,
    tickets: 0,
    clients: new Set(),
    invoices: new Set(),
    outstanding: 0,
    payments: 0,
    stock: 0,
    inventoryValue: 0,
  };
}

export function accumulateRow(
  acc: MetricAccumulator,
  row: AnalyticsFactRow
): void {
  if (row.documentKind === "creditNote") {
    acc.creditNotes += Math.abs(row.rawAmount);
  } else if (row.documentKind === "sale" || row.source === "sales") {
    acc.grossRevenue += Math.abs(row.rawAmount);
  } else if (row.rawAmount > 0 && row.source !== "payment" && row.source !== "stock") {
    acc.grossRevenue += row.rawAmount;
  }

  acc.netRevenue += row.amount;
  acc.margin += row.margin;
  acc.quantity += row.quantity;
  acc.cases += row.cases;
  acc.bottles += row.bottles;
  acc.tickets += row.ticketCount;
  acc.outstanding += row.outstanding;
  acc.payments += row.paymentAmount;
  acc.stock += row.stockQty;
  acc.inventoryValue += row.inventoryValue;

  if (row.customerCode) acc.clients.add(row.customerCode);
  else if (row.customerName) acc.clients.add(row.customerName.toLowerCase());

  if (row.invoiceNumber) acc.invoices.add(row.invoiceNumber);
}

export function finalizeMetrics(
  acc: MetricAccumulator,
  metrics: AnalyticsMetricId[]
): Record<string, number> {
  const net = acc.netRevenue;
  const margin = acc.margin;
  const tickets = acc.tickets;
  const all: Record<AnalyticsMetricId, number> = {
    revenue: net,
    grossRevenue: acc.grossRevenue,
    creditNotes: acc.creditNotes,
    netRevenue: net,
    margin,
    marginPercent: net !== 0 ? (margin / Math.abs(net)) * 100 : 0,
    quantity: acc.quantity,
    cases: acc.cases,
    bottles: acc.bottles,
    tickets,
    averageTicket: tickets > 0 ? net / tickets : 0,
    clients: acc.clients.size,
    invoices: acc.invoices.size,
    outstanding: acc.outstanding,
    payments: acc.payments,
    stock: acc.stock,
    inventoryValue: acc.inventoryValue,
  };

  const out: Record<string, number> = {};
  for (const m of metrics) out[m] = all[m] ?? 0;
  // Always expose core signed totals for summary consumers
  out.netRevenue = all.netRevenue;
  out.grossRevenue = all.grossRevenue;
  out.creditNotes = all.creditNotes;
  out.margin = all.margin;
  return out;
}

export function aggregateMetrics(
  rows: AnalyticsFactRow[],
  metrics: AnalyticsMetricId[]
): Record<string, number> {
  const acc = createAccumulator();
  for (const row of rows) accumulateRow(acc, row);
  return finalizeMetrics(acc, metrics);
}
