/**
 * Smart import orchestrator — dry run + safe persistence (Sprint A4).
 */

import type { AnalyticsImportMode } from "../../config/importModes";
import { ANALYTICS_IMPORT_MODES } from "../../config/importModes";
import type { AnalyticsImportSourceType } from "../../models/import";
import type {
  DuplicateSummary,
  EntityChange,
  ImportResult,
  ImportStatistics,
} from "../../models/import/ImportResult";
import type { ParserResult } from "../../models/parser";
import { auth } from "../../../firebase/firebaseConfig";
import {
  detectDuplicateCustomers,
  detectDuplicateInvoices,
  detectDuplicatePayments,
  detectDuplicateProducts,
  detectDuplicateStock,
  detectDuplicateSuppliers,
  detectEntityChanges,
  resolveDuplicates,
} from "./deduplication";
import { DuplicateFileError } from "./DuplicateFileError";
import { commitBatches, type BatchOp } from "./persistence/batchWriter";
import { planCustomerUpserts } from "./persistence/customerRepository";
import {
  findImportHistoryByFileHash,
  saveImportHistory,
} from "./persistence/historyRepository";
import { importLog } from "./persistence/importLogger";
import { planInvoiceUpserts } from "./persistence/invoiceRepository";
import { planPaymentUpserts } from "./persistence/paymentRepository";
import { planProductUpserts } from "./persistence/productRepository";
import {
  planSalespersonUpserts,
  planSalesUpserts,
} from "./persistence/salesRepository";
import { validateSalesDuplicatesAfterImport } from "./persistence/salesDuplicateValidation";
import { planStockUpserts } from "./persistence/stockRepository";
import { planSupplierUpserts } from "./persistence/supplierRepository";
import {
  appendJobPaths,
  beginImportJob,
  createJobId,
  failAndRollback,
  finishImportJob,
} from "./persistence/transactionManager";

const MS_PER_WRITE = 8;
const DUPLICATE_FILE_MESSAGE = "This file has already been imported.";

export type SmartImportProgress = {
  phase: string;
  percent: number;
  detail?: string;
};

async function assertFileNotAlreadyImported(
  fileHash: string | undefined,
  fileName: string
): Promise<void> {
  if (!fileHash) return;
  const prior = await findImportHistoryByFileHash(fileHash);
  if (prior) {
    importLog("warn", DUPLICATE_FILE_MESSAGE, {
      fileHash,
      fileName,
      priorJobId: prior.jobId,
      priorDate: prior.date,
    });
    throw new DuplicateFileError(DUPLICATE_FILE_MESSAGE);
  }
}

async function planOpsForSource(
  sourceType: AnalyticsImportSourceType,
  rows: ParserResult["rows"],
  jobId: string
): Promise<{ ops: BatchOp[]; changes: EntityChange[] }> {
  const allOps: BatchOp[] = [];
  const allChanges: EntityChange[] = [];

  const push = (r: { ops: BatchOp[]; changes: EntityChange[] }) => {
    allOps.push(...r.ops);
    allChanges.push(...r.changes);
  };

  if (sourceType === "customerMaster") {
    push(await planCustomerUpserts(rows, jobId));
  } else if (sourceType === "journalDeVente") {
    // Reuse existing Analytics entities — plan related masters first
    push(await planCustomerUpserts(rows, jobId));
    push(await planProductUpserts(rows, jobId));
    push(await planSupplierUpserts(rows, jobId));
    push(await planSalespersonUpserts(rows, jobId));
    push(await planSalesUpserts(rows, jobId));
  } else if (sourceType === "releveDeCompte") {
    push(await planCustomerUpserts(rows, jobId));
    push(await planInvoiceUpserts(rows, jobId));
    push(await planPaymentUpserts(rows, jobId));
  } else if (sourceType === "liveStockGoodlands") {
    push(await planProductUpserts(rows, jobId));
    push(await planSupplierUpserts(rows, jobId));
    push(await planStockUpserts(rows, jobId));
  }

  return { ops: allOps, changes: allChanges };
}

function countByEntity(
  changes: EntityChange[],
  entity: EntityChange["entity"],
  kind: EntityChange["kind"]
): number {
  return changes.filter((c) => c.entity === entity && c.kind === kind).length;
}

function buildStatistics(
  rowsScanned: number,
  changes: EntityChange[],
  warningCount: number,
  errorCount: number,
  durationMs: number
): ImportStatistics {
  const tallies = detectEntityChanges(changes);
  const estimatedWriteCount = tallies.created + tallies.updated;
  return {
    rowsScanned,
    rowsImported: tallies.created,
    rowsUpdated: tallies.updated,
    rowsSkipped: tallies.skipped,
    duplicatesPrevented: tallies.skipped,
    newInvoices: countByEntity(changes, "invoice", "create"),
    existingInvoices: countByEntity(changes, "invoice", "skip"),
    newCustomers: countByEntity(changes, "customer", "create"),
    existingCustomers: countByEntity(changes, "customer", "skip"),
    newProducts: countByEntity(changes, "product", "create"),
    existingProducts: countByEntity(changes, "product", "skip"),
    newSuppliers: countByEntity(changes, "supplier", "create"),
    existingSuppliers: countByEntity(changes, "supplier", "skip"),
    newPayments: countByEntity(changes, "payment", "create"),
    existingPayments: countByEntity(changes, "payment", "skip"),
    newStock: countByEntity(changes, "stock", "create"),
    existingStock: countByEntity(changes, "stock", "skip"),
    newSales: countByEntity(changes, "sales", "create"),
    existingSales: countByEntity(changes, "sales", "skip"),
    warnings: warningCount,
    errors: errorCount,
    estimatedWriteCount,
    estimatedDurationMs: estimatedWriteCount * MS_PER_WRITE,
    durationMs,
  };
}

async function buildDuplicateSummary(
  sourceType: AnalyticsImportSourceType,
  rows: ParserResult["rows"]
): Promise<DuplicateSummary> {
  if (sourceType === "customerMaster") {
    const c = await detectDuplicateCustomers(rows);
    return resolveDuplicates({ customers: c.inFileDupes });
  }
  if (sourceType === "journalDeVente") {
    const [c, p, s] = await Promise.all([
      detectDuplicateCustomers(rows),
      detectDuplicateProducts(rows),
      detectDuplicateSuppliers(rows),
    ]);
    return resolveDuplicates({
      customers: c.inFileDupes,
      products: p.inFileDupes,
      suppliers: s.inFileDupes,
    });
  }
  if (sourceType === "releveDeCompte") {
    const [c, i, pay] = await Promise.all([
      detectDuplicateCustomers(rows),
      detectDuplicateInvoices(rows),
      detectDuplicatePayments(rows),
    ]);
    return resolveDuplicates({
      customers: c.inFileDupes,
      invoices: i.inFileDupes,
      payments: pay.inFileDupes,
    });
  }
  const [p, s, st] = await Promise.all([
    detectDuplicateProducts(rows),
    detectDuplicateSuppliers(rows),
    detectDuplicateStock(rows),
  ]);
  return resolveDuplicates({
    products: p.inFileDupes,
    suppliers: s.inFileDupes,
    stock: st.inFileDupes,
  });
}

/**
 * Analyse only — dry run. No writes.
 */
export async function analyseImport(
  parserResult: ParserResult,
  mode: AnalyticsImportMode,
  onProgress?: (p: SmartImportProgress) => void
): Promise<ImportResult> {
  if (mode === ANALYTICS_IMPORT_MODES.rebuild) {
    return {
      ok: false,
      dryRun: true,
      importType: parserResult.importType as AnalyticsImportSourceType,
      mode,
      fileName: parserResult.fileName,
      jobId: "",
      statistics: buildStatistics(parserResult.rowsRead, [], 0, 1, 0),
      duplicates: resolveDuplicates({}),
      changes: [],
      warnings: [],
      errors: ["Rebuild mode is reserved — not implemented in Sprint A4."],
      status: "failed",
      message: "Rebuild is architecture-only.",
    };
  }

  const started = performance.now();
  const sourceType = parserResult.importType as AnalyticsImportSourceType;
  const jobId = createJobId();

  onProgress?.({ phase: "Duplicate detection", percent: 20 });
  const duplicates = await buildDuplicateSummary(sourceType, parserResult.rows);

  onProgress?.({ phase: "Planning upserts", percent: 55 });
  const { changes } = await planOpsForSource(
    sourceType,
    parserResult.rows,
    jobId
  );

  onProgress?.({ phase: "Dry run ready", percent: 100 });
  const durationMs = Math.round(performance.now() - started);
  const warnings = parserResult.issues
    .filter((i) => i.severity === "warning")
    .map((i) => i.message);
  const errors = parserResult.issues
    .filter((i) => i.severity === "error")
    .map((i) => i.message);

  // Soft check — warn in dry run if file was already imported
  if (parserResult.fileHash) {
    const prior = await findImportHistoryByFileHash(parserResult.fileHash);
    if (prior) {
      errors.push(DUPLICATE_FILE_MESSAGE);
    }
  }

  const statistics = buildStatistics(
    parserResult.rowsRead,
    changes,
    warnings.length,
    errors.length,
    durationMs
  );

  return {
    ok: errors.length === 0,
    dryRun: true,
    importType: sourceType,
    mode,
    fileName: parserResult.fileName,
    jobId,
    statistics,
    duplicates,
    changes: changes.slice(0, 500),
    warnings: warnings.slice(0, 100),
    errors,
    status: "dryRunReady",
    message: "Dry run complete — nothing was saved.",
  };
}

/**
 * Commit import after user confirmation.
 */
export async function commitImport(
  parserResult: ParserResult,
  mode: AnalyticsImportMode,
  options: {
    signal?: AbortSignal;
    onProgress?: (p: SmartImportProgress) => void;
  } = {}
): Promise<ImportResult> {
  if (mode === ANALYTICS_IMPORT_MODES.rebuild) {
    throw new Error("Rebuild mode is not implemented.");
  }

  // Hard gate: same file bytes must not be imported twice.
  options.onProgress?.({ phase: "Checking file history", percent: 2 });
  await assertFileNotAlreadyImported(
    parserResult.fileHash,
    parserResult.fileName
  );

  const started = performance.now();
  const sourceType = parserResult.importType as AnalyticsImportSourceType;
  const jobId = createJobId();
  const writtenPaths: string[] = [];

  options.onProgress?.({ phase: "Starting transaction", percent: 5 });
  await beginImportJob({
    jobId,
    importType: sourceType,
    mode,
    fileName: parserResult.fileName,
  });

  try {
    options.onProgress?.({ phase: "Planning writes", percent: 15 });
    const { ops, changes } = await planOpsForSource(
      sourceType,
      parserResult.rows,
      jobId
    );

    const duplicates = await buildDuplicateSummary(
      sourceType,
      parserResult.rows
    );

    options.onProgress?.({ phase: "Batch save", percent: 25 });
    await commitBatches(ops, {
      signal: options.signal,
      onProgress: (p) => {
        const pct =
          25 + Math.round((p.written / Math.max(p.total, 1)) * 55);
        options.onProgress?.({
          phase: "Batch save",
          percent: Math.min(pct, 80),
          detail: `${p.written}/${p.total}`,
        });
      },
      onBatchCommitted: async (paths) => {
        writtenPaths.push(...paths);
        await appendJobPaths(jobId, paths);
      },
    });

    const postImportErrors: string[] = [];
    if (sourceType === "journalDeVente") {
      options.onProgress?.({
        phase: "Validating sales duplicates",
        percent: 88,
      });
      const validation = await validateSalesDuplicatesAfterImport();
      if (validation.hasDuplicates && validation.errorMessage) {
        postImportErrors.push(validation.errorMessage);
      }
    }

    const durationMs = Math.round(performance.now() - started);
    const warnings = parserResult.issues
      .filter((i) => i.severity === "warning")
      .map((i) => i.message);
    const statistics = buildStatistics(
      parserResult.rowsRead,
      changes,
      warnings.length,
      postImportErrors.length,
      durationMs
    );

    await finishImportJob(
      jobId,
      postImportErrors.length ? "failed" : "completed",
      postImportErrors[0]
    );

    const user = auth.currentUser;
    await saveImportHistory({
      importType: sourceType,
      mode,
      user: user?.email || user?.uid || "unknown",
      userId: user?.uid || "",
      date: new Date().toISOString(),
      durationMs,
      rowsRead: parserResult.rowsRead,
      rowsImported: statistics.rowsImported,
      rowsUpdated: statistics.rowsUpdated,
      rowsSkipped: statistics.rowsSkipped,
      duplicates: statistics.duplicatesPrevented,
      warnings: warnings.length,
      errors: postImportErrors.length,
      status: postImportErrors.length ? "failed" : "completed",
      fileName: parserResult.fileName,
      jobId,
      fileHash: parserResult.fileHash || null,
    });

    importLog("info", "Import completed", {
      jobId,
      durationMs,
      postImportErrors: postImportErrors.length,
    });
    options.onProgress?.({ phase: "Completed", percent: 100 });

    return {
      ok: postImportErrors.length === 0,
      dryRun: false,
      importType: sourceType,
      mode,
      fileName: parserResult.fileName,
      jobId,
      statistics,
      duplicates,
      changes: changes.slice(0, 500),
      warnings: warnings.slice(0, 100),
      errors: postImportErrors,
      status: postImportErrors.length ? "failed" : "completed",
      message: postImportErrors.length
        ? postImportErrors[0]
        : "Import completed successfully.",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const cancelled = err instanceof DOMException && err.name === "AbortError";
    importLog("error", message, { jobId });
    if (cancelled) {
      await failAndRollback(jobId, writtenPaths, "Cancelled by user");
      throw err;
    }
    await failAndRollback(jobId, writtenPaths, message);
    throw err;
  }
}
