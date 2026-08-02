/**
 * Single source of truth for Analytics metric formulas (Power BI parity).
 *
 * Revenue HT     = SUM(sale TOTAL_VENTE_HT)
 * Credit Notes   = SUM(credit-note amounts)
 * Net Revenue    = Revenue HT − Credit Notes
 * Margin         = SUM(MARGE)
 * Margin %       = Margin / Revenue HT          (never average %)
 * Quantity       = SUM(QTE)
 * Tickets        = DISTINCTCOUNT(TICKET / invoice)
 * Average Basket = Revenue HT / DISTINCTCOUNT(TICKET)
 * Active Customers = DISTINCTCOUNT(Customer Code)
 *
 * All widgets must aggregate via accumulateRow → finalizeMetrics only.
 */

import type { AnalyticsFactRow, AnalyticsMetricId } from "./queryTypes";

export type MetricAccumulator = {
  /** Revenue HT — positive sales only. */
  grossRevenue: number;
  /** Absolute credit-note amount total. */
  creditNotes: number;
  /** Signed margin sum. */
  margin: number;
  /** Signed quantity sum. */
  quantity: number;
  cases: number;
  bottles: number;
  /** Line cost sum (DPA_TOTAL_HT). Does not alter Margin / Revenue HT. */
  cost: number;
  /** Distinct ticket / invoice ids. */
  ticketIds: Set<string>;
  /** Distinct customer codes (fallback: name). */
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
    margin: 0,
    quantity: 0,
    cases: 0,
    bottles: 0,
    cost: 0,
    ticketIds: new Set(),
    clients: new Set(),
    invoices: new Set(),
    outstanding: 0,
    payments: 0,
    stock: 0,
    inventoryValue: 0,
  };
}

function isSalesTransaction(row: AnalyticsFactRow): boolean {
  return (
    row.source === "sales" ||
    row.documentKind === "sale" ||
    row.documentKind === "creditNote"
  );
}

/**
 * Fold one fact into the accumulator.
 * Credit-note signs on amount/margin/quantity are already applied on the fact.
 */
export function accumulateRow(
  acc: MetricAccumulator,
  row: AnalyticsFactRow
): void {
  if (row.documentKind === "creditNote") {
    acc.creditNotes += Math.abs(row.rawAmount);
  } else if (row.documentKind === "sale" || row.source === "sales") {
    acc.grossRevenue += Math.abs(row.rawAmount);
  } else if (
    row.rawAmount > 0 &&
    row.source !== "payment" &&
    row.source !== "stock"
  ) {
    // Invoice-only warehouse (no Journal lines): treat positive HT as Revenue.
    acc.grossRevenue += row.rawAmount;
  }

  // Margin & quantity: signed contributions (credits already negative).
  if (row.source !== "payment" && row.source !== "stock") {
    acc.margin += row.margin;
    acc.quantity += row.quantity;
    acc.cases += row.cases;
    acc.bottles += row.bottles;
    // Cost is additive metadata — never used to recompute Revenue HT / Margin.
    acc.cost += row.cost;
  }

  acc.outstanding += row.outstanding;
  acc.payments += row.paymentAmount;
  acc.stock += row.stockQty;
  acc.inventoryValue += row.inventoryValue;

  // Tickets / customers / invoices — transactional rows only (Power BI DISTINCTCOUNT).
  if (isSalesTransaction(row) || (row.source === "invoice" && row.rawAmount !== 0)) {
    if (row.invoiceNumber) {
      acc.ticketIds.add(row.invoiceNumber);
      acc.invoices.add(row.invoiceNumber);
    }
    if (row.customerCode) {
      acc.clients.add(row.customerCode.trim().toLowerCase());
    } else if (row.customerName) {
      acc.clients.add(row.customerName.trim().toLowerCase());
    }
  }
}

/**
 * Finalise totals from the accumulator.
 * Derived metrics always divide totals — never average percentages.
 */
export function finalizeMetrics(
  acc: MetricAccumulator,
  metrics: AnalyticsMetricId[]
): Record<string, number> {
  const revenueHt = acc.grossRevenue;
  const creditNotes = acc.creditNotes;
  // Net Revenue = Revenue HT − Credit Notes (single formula everywhere).
  const netRevenue = revenueHt - creditNotes;
  const margin = acc.margin;
  const tickets = acc.ticketIds.size;

  const all: Record<AnalyticsMetricId, number> = {
    revenue: revenueHt,
    grossRevenue: revenueHt,
    creditNotes,
    netRevenue,
    margin,
    // Margin % = Margin / Revenue HT (not Net).
    marginPercent: revenueHt !== 0 ? (margin / revenueHt) * 100 : 0,
    quantity: acc.quantity,
    cases: acc.cases,
    bottles: acc.bottles,
    tickets,
    // Average Basket = Revenue HT / DISTINCTCOUNT(TICKET).
    averageTicket: tickets > 0 ? revenueHt / tickets : 0,
    clients: acc.clients.size,
    invoices: acc.invoices.size,
    outstanding: acc.outstanding,
    payments: acc.payments,
    stock: acc.stock,
    inventoryValue: acc.inventoryValue,
    // Additive metrics — do not alter Revenue HT / Net / Margin formulas above.
    averageSellingPrice: acc.quantity !== 0 ? revenueHt / acc.quantity : 0,
    averageMargin: acc.quantity !== 0 ? margin / acc.quantity : 0,
    cost: acc.cost,
    grossProfit: revenueHt - acc.cost,
  };

  const out: Record<string, number> = {};
  for (const m of metrics) out[m] = all[m] ?? 0;
  // Always expose core totals for summary / validation consumers.
  out.revenue = all.revenue;
  out.grossRevenue = all.grossRevenue;
  out.creditNotes = all.creditNotes;
  out.netRevenue = all.netRevenue;
  out.margin = all.margin;
  out.marginPercent = all.marginPercent;
  out.quantity = all.quantity;
  out.tickets = all.tickets;
  out.averageTicket = all.averageTicket;
  out.clients = all.clients;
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
