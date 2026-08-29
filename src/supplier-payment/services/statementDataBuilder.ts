import type { SupplierAdjustment } from "../types/adjustment";
import type { SupplierInvoice } from "../types/invoice";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import type {
  BuildStatementInput,
  StatementLine,
  StatementOfAccountData,
} from "../types/statement";
import {
  collectSupplierCurrencies,
} from "./balanceCalculator";
import { isValidIsoDate } from "./dueDateCalculator";
import { roundMoney } from "./invoicePaymentStatus";

type PeriodEntry = {
  date: string;
  sortOrder: number;
  kind: "invoice" | "credit_note" | "gift" | "payment";
  reference: string;
  description: string | null;
  debit: number;
  credit: number;
};

const KIND_SORT: Record<PeriodEntry["kind"], number> = {
  invoice: 1,
  credit_note: 2,
  gift: 3,
  payment: 4,
};

function computePaymentAllocatedAmount(
  paymentId: string,
  allocations: SupplierAllocation[]
): number {
  return roundMoney(
    allocations
      .filter((row) => row.status === "active" && row.paymentId === paymentId)
      .reduce((sum, row) => sum + row.amount, 0)
  );
}

function computeBalanceBeforeDate(
  supplierId: string,
  currency: string,
  beforeDate: string,
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[],
  allocations: SupplierAllocation[]
): number {
  let balance = 0;

  for (const row of invoices) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.isActive &&
      row.invoiceDate < beforeDate
    ) {
      balance += row.amount;
    }
  }

  for (const row of adjustments) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.isActive &&
      row.date < beforeDate
    ) {
      balance -= row.amount;
    }
  }

  for (const row of payments) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.status === "active" &&
      row.paymentDate < beforeDate
    ) {
      balance -= computePaymentAllocatedAmount(row.id, allocations);
    }
  }

  return roundMoney(balance);
}

function computeUnallocatedPayments(
  supplierId: string,
  currency: string,
  payments: SupplierPayment[],
  allocations: SupplierAllocation[]
): number {
  const activePayments = payments.filter(
    (row) =>
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.status === "active"
  );
  const paymentTotal = roundMoney(activePayments.reduce((sum, row) => sum + row.amount, 0));
  const allocatedTotal = roundMoney(
    allocations
      .filter(
        (row) =>
          row.supplierId === supplierId &&
          row.currency === currency &&
          row.status === "active"
      )
      .reduce((sum, row) => sum + row.amount, 0)
  );
  return roundMoney(Math.max(0, paymentTotal - allocatedTotal));
}

function buildPeriodEntries(
  supplierId: string,
  currency: string,
  fromDate: string,
  toDate: string,
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[],
  allocations: SupplierAllocation[]
): PeriodEntry[] {
  const entries: PeriodEntry[] = [];

  for (const row of invoices) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.isActive &&
      row.invoiceDate >= fromDate &&
      row.invoiceDate <= toDate
    ) {
      entries.push({
        date: row.invoiceDate,
        sortOrder: KIND_SORT.invoice,
        kind: "invoice",
        reference: row.invoiceNumber,
        description: row.notes,
        debit: roundMoney(row.amount),
        credit: 0,
      });
    }
  }

  for (const row of adjustments) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.isActive &&
      row.date >= fromDate &&
      row.date <= toDate
    ) {
      if (row.type === "credit_note") {
        entries.push({
          date: row.date,
          sortOrder: KIND_SORT.credit_note,
          kind: "credit_note",
          reference: row.referenceNumber ?? "Credit Note",
          description: row.notes,
          debit: 0,
          credit: roundMoney(row.amount),
        });
      } else {
        entries.push({
          date: row.date,
          sortOrder: KIND_SORT.gift,
          kind: "gift",
          reference: row.referenceNumber ?? "Gift",
          description: row.notes,
          debit: 0,
          credit: roundMoney(row.amount),
        });
      }
    }
  }

  for (const row of payments) {
    if (
      row.supplierId === supplierId &&
      row.currency === currency &&
      row.status === "active" &&
      row.paymentDate >= fromDate &&
      row.paymentDate <= toDate
    ) {
      const allocated = computePaymentAllocatedAmount(row.id, allocations);
      if (allocated > 0) {
        entries.push({
          date: row.paymentDate,
          sortOrder: KIND_SORT.payment,
          kind: "payment",
          reference: row.paymentReference ?? row.paidVia,
          description: row.notes,
          debit: 0,
          credit: allocated,
        });
      }
    }
  }

  entries.sort((a, b) => {
    const dateCmp = a.date.localeCompare(b.date);
    if (dateCmp !== 0) return dateCmp;
    return a.sortOrder - b.sortOrder;
  });

  return entries;
}

function typeLabelForKind(kind: PeriodEntry["kind"]): string {
  switch (kind) {
    case "invoice":
      return "Invoice";
    case "credit_note":
      return "Credit Note";
    case "gift":
      return "Gift / Cadeau";
    case "payment":
      return "Payment";
  }
}

export function buildStatementOfAccountData(
  referenceNumber: string,
  generatedAt: string,
  input: BuildStatementInput
): StatementOfAccountData {
  const {
    supplier,
    fromDate,
    toDate,
    currency,
    invoices,
    adjustments,
    payments,
    allocations,
  } = input;

  const openingBalance = computeBalanceBeforeDate(
    supplier.id,
    currency,
    fromDate,
    invoices,
    adjustments,
    payments,
    allocations
  );

  const periodEntries = buildPeriodEntries(
    supplier.id,
    currency,
    fromDate,
    toDate,
    invoices,
    adjustments,
    payments,
    allocations
  );

  const lines: StatementLine[] = [];
  let runningBalance = openingBalance;

  lines.push({
    date: "",
    kind: "opening",
    typeLabel: "Opening Balance",
    reference: "",
    description: null,
    debit: 0,
    credit: 0,
    balance: openingBalance,
  });

  let totalInvoices = 0;
  let totalCreditNotes = 0;
  let totalGifts = 0;
  let totalPayments = 0;

  for (const entry of periodEntries) {
    runningBalance = roundMoney(runningBalance + entry.debit - entry.credit);
    lines.push({
      date: entry.date,
      kind: entry.kind,
      typeLabel: typeLabelForKind(entry.kind),
      reference: entry.reference,
      description: entry.description,
      debit: entry.debit,
      credit: entry.credit,
      balance: runningBalance,
    });

    if (entry.kind === "invoice") totalInvoices += entry.debit;
    if (entry.kind === "credit_note") totalCreditNotes += entry.credit;
    if (entry.kind === "gift") totalGifts += entry.credit;
    if (entry.kind === "payment") totalPayments += entry.credit;
  }

  const closingBalance = runningBalance;

  lines.push({
    date: "",
    kind: "closing",
    typeLabel: "Closing Balance",
    reference: "",
    description: null,
    debit: 0,
    credit: 0,
    balance: closingBalance,
  });

  const unallocatedPayments = computeUnallocatedPayments(
    supplier.id,
    currency,
    payments,
    allocations
  );

  const supplierInvoices = invoices.filter((row) => row.supplierId === supplier.id);
  const supplierAdjustments = adjustments.filter((row) => row.supplierId === supplier.id);
  const supplierPayments = payments.filter((row) => row.supplierId === supplier.id);
  const supplierCurrencies = collectSupplierCurrencies(
    supplierInvoices,
    supplierAdjustments,
    supplierPayments
  );
  const hasExcludedCurrencies = supplierCurrencies.some((row) => row !== currency);

  return {
    referenceNumber,
    generatedAt,
    supplierId: supplier.id,
    supplierName: supplier.name,
    supplierContactName: supplier.contactName,
    supplierEmail: supplier.email,
    supplierPhone: supplier.phone,
    supplierCountry: supplier.country,
    fromDate,
    toDate,
    currency,
    openingBalance,
    totalInvoices: roundMoney(totalInvoices),
    totalCreditNotes: roundMoney(totalCreditNotes),
    totalGifts: roundMoney(totalGifts),
    totalPayments: roundMoney(totalPayments),
    closingBalance,
    unallocatedPayments,
    hasExcludedCurrencies,
    lines,
  };
}

export function validateStatementDateRange(
  fromDate: string,
  toDate: string
): string | null {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) {
    return "Please enter valid dates.";
  }
  if (fromDate > toDate) {
    return "From date must be on or before to date.";
  }
  return null;
}

export function defaultStatementFromDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function defaultStatementToDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function supplierStatementCurrencies(
  supplierId: string,
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[]
): string[] {
  return collectSupplierCurrencies(
    invoices.filter((r) => r.supplierId === supplierId),
    adjustments.filter((r) => r.supplierId === supplierId),
    payments.filter((r) => r.supplierId === supplierId)
  );
}

export function isSupplierCreditBalance(balance: number): boolean {
  return balance < 0;
}
