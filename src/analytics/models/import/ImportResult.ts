/**
 * Import job / result models (Sprint A4).
 */

import type { AnalyticsImportMode } from "../../config/importModes";
import type { AnalyticsImportSourceType } from "./importJob";

export type AnalyticsImportJobStatusA4 =
  | "idle"
  | "parsing"
  | "analysing"
  | "dryRunReady"
  | "awaitingConfirmation"
  | "importing"
  | "completed"
  | "cancelled"
  | "failed"
  | "rolledBack";

export type ImportJobRecord = {
  id: string;
  importType: AnalyticsImportSourceType;
  mode: AnalyticsImportMode;
  fileName: string;
  userId: string;
  userEmail: string;
  status: AnalyticsImportJobStatusA4;
  startedAt: string;
  completedAt: string | null;
  writtenDocPaths: string[];
  errorMessage: string | null;
};

export type ImportStatistics = {
  rowsScanned: number;
  rowsImported: number;
  rowsUpdated: number;
  rowsSkipped: number;
  duplicatesPrevented: number;
  newInvoices: number;
  existingInvoices: number;
  newCustomers: number;
  existingCustomers: number;
  newProducts: number;
  existingProducts: number;
  newSuppliers: number;
  existingSuppliers: number;
  newPayments: number;
  existingPayments: number;
  newStock: number;
  existingStock: number;
  newSales: number;
  existingSales: number;
  warnings: number;
  errors: number;
  estimatedWriteCount: number;
  estimatedDurationMs: number;
  durationMs: number;
};

export type DuplicateSummary = {
  invoices: number;
  customers: number;
  products: number;
  suppliers: number;
  payments: number;
  stock: number;
  sales: number;
  total: number;
};

export type EntityChangeKind = "create" | "update" | "skip";

export type EntityChange = {
  entity:
    | "customer"
    | "supplier"
    | "product"
    | "invoice"
    | "payment"
    | "stock"
    | "sales"
    | "salesperson";
  key: string;
  kind: EntityChangeKind;
  changedFields?: string[];
};

export type ImportResult = {
  ok: boolean;
  dryRun: boolean;
  importType: AnalyticsImportSourceType;
  mode: AnalyticsImportMode;
  fileName: string;
  jobId: string;
  statistics: ImportStatistics;
  duplicates: DuplicateSummary;
  changes: EntityChange[];
  warnings: string[];
  errors: string[];
  status: AnalyticsImportJobStatusA4;
  message: string;
};

export type ImportHistoryRecord = {
  id: string;
  importType: AnalyticsImportSourceType;
  mode: AnalyticsImportMode;
  user: string;
  userId: string;
  date: string;
  durationMs: number;
  rowsRead: number;
  rowsImported: number;
  rowsUpdated: number;
  rowsSkipped: number;
  duplicates: number;
  warnings: number;
  errors: number;
  status: "completed" | "failed" | "cancelled" | "rolledBack";
  fileName: string;
  jobId: string;
  /** SHA-256 of the imported file bytes — used to block re-import of the same file. */
  fileHash?: string | null;
};
