/**
 * Analytics Import Engine — Sprint A3.
 * Real Excel parse → in-memory preview. No Firestore writes. No import persistence.
 */

import type { AnalyticsImportMode } from "../../config/importModes";
import type {
  AnalyticsImportErrorCode,
  AnalyticsImportJob,
  AnalyticsImportJobStatus,
  AnalyticsImportSourceType,
  AnalyticsImportSummary,
  AnalyticsValidationResult,
} from "../../models/import";
import type { ParserResult } from "../../models/parser";
import { AnalyticsParserError } from "../parser/parserErrors";
import { runAnalyticsParser } from "../parser/runParser";
import { summarizeParserResult } from "../parser/previewBuilder";
import { sha256HexFromBuffer } from "../../utils/hash";
import { findImportHistoryByFileHash } from "./persistence/historyRepository";
import { DuplicateFileError } from "./DuplicateFileError";

export type ImportEngineStage =
  | "idle"
  | "fileSelected"
  | "loadingWorkbook"
  | "detectingWorksheet"
  | "mappingColumns"
  | "validating"
  | "generatingPreview"
  | "previewReady"
  | "failed";

export type ImportEngineState = {
  job: AnalyticsImportJob | null;
  stage: ImportEngineStage;
  validation: AnalyticsValidationResult | null;
  preview: ReturnType<typeof summarizeParserResult> | null;
  summary: AnalyticsImportSummary | null;
  parserResult: ParserResult | null;
  progressPercent: number;
  progressLabel: string;
};

export function createIdleEngineState(): ImportEngineState {
  return {
    job: null,
    stage: "idle",
    validation: null,
    preview: null,
    summary: null,
    parserResult: null,
    progressPercent: 0,
    progressLabel: "",
  };
}

function newJobId(): string {
  return `aij_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createImportJob(
  sourceType: AnalyticsImportSourceType,
  mode: AnalyticsImportMode = "initial"
): AnalyticsImportJob {
  return {
    id: newJobId(),
    sourceType,
    domainId: sourceType,
    mode,
    status: "idle",
    fileName: null,
    fileSizeBytes: null,
    selectedAt: null,
    startedAt: null,
    completedAt: null,
    errorCode: null,
    errorMessage: null,
  };
}

function withStatus(
  job: AnalyticsImportJob,
  status: AnalyticsImportJobStatus,
  patch: Partial<AnalyticsImportJob> = {}
): AnalyticsImportJob {
  return { ...job, status, ...patch };
}

function mapParserError(
  err: unknown
): { code: AnalyticsImportErrorCode; message: string } {
  if (err instanceof DuplicateFileError) {
    return { code: "duplicate_file", message: err.message };
  }
  if (err instanceof AnalyticsParserError) {
    if (err.code === "invalid_file") {
      return { code: "invalid_file", message: err.message };
    }
    if (err.code === "unsupported_worksheet" || err.code === "empty_workbook") {
      return { code: "wrong_worksheet", message: err.message };
    }
    if (err.code === "missing_columns") {
      return { code: "validation_failed", message: err.message };
    }
    return { code: "import_failed", message: err.message };
  }
  const raw = err instanceof Error ? err.message : String(err ?? "");
  if (raw === "This file has already been imported.") {
    return { code: "duplicate_file", message: raw };
  }
  return { code: "unknown_error", message: raw || "Unknown error." };
}

function toValidation(result: ParserResult): AnalyticsValidationResult {
  const issues = result.issues.map((i) => ({
    code: "custom" as const,
    severity: i.severity,
    message: i.message,
    rowIndex: i.rowIndex,
    field: i.field,
  }));
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  return {
    ok: result.ok && errorCount === 0,
    issueCount: issues.length,
    errorCount,
    warningCount,
    issues,
  };
}

/**
 * Parse Excel and build an in-memory preview. Does NOT save data.
 */
export async function runParsePreviewWorkflow(
  sourceType: AnalyticsImportSourceType,
  file: File,
  mode: AnalyticsImportMode,
  onProgress?: (state: ImportEngineState) => void
): Promise<ImportEngineState> {
  let job = createImportJob(sourceType, mode);
  job = withStatus(job, "fileSelected", {
    fileName: file.name,
    fileSizeBytes: file.size,
    selectedAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
  });

  const emit = (
    stage: ImportEngineStage,
    percent: number,
    label: string,
    patch: Partial<ImportEngineState> = {}
  ) => {
    const state: ImportEngineState = {
      job,
      stage,
      validation: null,
      preview: null,
      summary: null,
      parserResult: null,
      progressPercent: percent,
      progressLabel: label,
      ...patch,
    };
    onProgress?.(state);
    return state;
  };

  emit("fileSelected", 5, "Upload File");

  try {
    emit("loadingWorkbook", 8, "Hashing file");
    const fileHash = await sha256HexFromBuffer(await file.arrayBuffer());
    const prior = await findImportHistoryByFileHash(fileHash);
    if (prior) {
      throw new DuplicateFileError("This file has already been imported.");
    }

    const parserResult = await runAnalyticsParser(file, sourceType, (p) => {
      let stage: ImportEngineStage = "loadingWorkbook";
      if (p.phase.includes("worksheet")) stage = "detectingWorksheet";
      else if (p.phase.includes("header") || p.phase.includes("Mapping")) {
        stage = "mappingColumns";
      } else if (p.phase.includes("Reading") || p.phase.includes("Validat")) {
        stage = "validating";
      } else if (p.phase.includes("statistic") || p.phase.includes("Preview")) {
        stage = "generatingPreview";
      }
      job = withStatus(job, stage === "mappingColumns" ? "mappingColumns" : "validating");
      emit(stage, p.percent, p.detail ? `${p.phase} (${p.detail})` : p.phase);
    });

    parserResult.fileHash = fileHash;

    const validation = toValidation(parserResult);
    const preview = summarizeParserResult(parserResult);
    job = withStatus(job, "readyToImport", {
      completedAt: new Date().toISOString(),
    });

    const done: ImportEngineState = {
      job,
      stage: "previewReady",
      validation,
      preview,
      summary: {
        imported: 0,
        updated: 0,
        skipped: 0,
        rejected: 0,
        duplicateRecords: 0,
        validationErrors: validation.errorCount,
        elapsedMs: parserResult.durationMs,
        status: parserResult.ok ? "success" : "partial",
        message:
          "Preview only — nothing was saved. Firestore writes are disabled.",
      },
      parserResult,
      progressPercent: 100,
      progressLabel: "Preview ready",
    };
    onProgress?.(done);
    return done;
  } catch (err) {
    const { code, message } = mapParserError(err);
    job = withStatus(job, "failed", {
      errorCode: code,
      errorMessage: message,
      completedAt: new Date().toISOString(),
    });
    const failed: ImportEngineState = {
      job,
      stage: "failed",
      validation: null,
      preview: null,
      summary: null,
      parserResult: null,
      progressPercent: 0,
      progressLabel: message,
    };
    onProgress?.(failed);
    return failed;
  }
}

/** @deprecated A2 placeholder — use runParsePreviewWorkflow */
export const runPlaceholderImportWorkflowSafe = runParsePreviewWorkflow;
