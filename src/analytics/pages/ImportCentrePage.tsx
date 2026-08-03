/**
 * Seaboxx Analytics — Import Centre (Sprint A4).
 * Parse → Analyse (dry run) → Confirm Import → Persist with dedupe.
 */

import { useCallback, useMemo, useState } from "react";
import AnalyticsNav from "../components/AnalyticsNav";
import DryRunSummary from "../components/import/DryRunSummary";
import EmptyImportState from "../components/import/EmptyImportState";
import ImportCard, {
  type ImportCardStatus,
} from "../components/import/ImportCard";
import ImportErrorState from "../components/import/ImportErrorState";
import ImportHistoryTable from "../components/import/ImportHistoryTable";
import ImportProgress from "../components/import/ImportProgress";
import ImportResultSummary from "../components/import/ImportResultSummary";
import ImportSuccessDialog from "../components/import/ImportSuccessDialog";
import ImportToolbar from "../components/import/ImportToolbar";
import ParserPreviewPanel from "../components/import/ParserPreviewPanel";
import ParserPreviewTable from "../components/import/ParserPreviewTable";
import ParserStatistics from "../components/import/ParserStatistics";
import ValidationSummary from "../components/import/ValidationSummary";
import { ANALYTICS_IMPORT_MODES } from "../config/importModes";
import { useImportEngine } from "../hooks/useImportEngine";
import { useImportHistory } from "../hooks/useImportHistory";
import type { AnalyticsImportSourceType } from "../models/import";

const SOURCES: AnalyticsImportSourceType[] = [
  "customerMaster",
  "journalDeVente",
  "releveDeCompte",
  "liveStockGoodlands",
];

export default function ImportCentrePage() {
  const engine = useImportEngine();
  const history = useImportHistory();
  const [showHistory, setShowHistory] = useState(false);

  const cardStatus = useCallback(
    (source: AnalyticsImportSourceType): ImportCardStatus => {
      const parsed =
        engine.state.parserResult?.importType === source
          ? engine.state.parserResult
          : null;
      if (engine.importResult?.importType === source) {
        return {
          statusLabel: "Imported",
          lastImport: "Just now",
          rows: String(engine.importResult.statistics.rowsScanned),
        };
      }
      if (parsed) {
        return {
          statusLabel: parsed.ok ? "Preview ready" : "Validation issues",
          lastImport: "In-memory preview",
          rows: String(parsed.rowsRead),
        };
      }
      const latest = history.entries.find((e) => e.importType === source);
      if (latest) {
        return {
          statusLabel: latest.status,
          lastImport: latest.date.slice(0, 19).replace("T", " "),
          rows: String(latest.rowsRead),
        };
      }
      return {
        statusLabel: "Never imported",
        lastImport: "—",
        rows: "—",
      };
    },
    [engine.state.parserResult, engine.importResult, history.entries]
  );

  const hasPreview = Boolean(engine.state.parserResult);
  const canPersist =
    hasPreview &&
    engine.state.stage === "previewReady" &&
    engine.mode !== ANALYTICS_IMPORT_MODES.rebuild;

  const onUpload = useCallback(
    async (sourceType: AnalyticsImportSourceType, file: File) => {
      engine.clearActionError();
      await engine.startParse(sourceType, file);
    },
    [engine]
  );

  const mappedFields = useMemo(
    () =>
      engine.state.parserResult?.columnMatches.map((m) => m.targetField) ?? [],
    [engine.state.parserResult]
  );

  const errorCode = useMemo(
    () =>
      engine.actionErrorCode ??
      (engine.state.stage === "failed"
        ? engine.state.job?.errorCode ?? null
        : null),
    [engine.actionErrorCode, engine.state]
  );

  const errorDetail = useMemo(
    () =>
      engine.actionErrorDetail ||
      engine.state.job?.errorMessage ||
      null,
    [engine.actionErrorDetail, engine.state.job?.errorMessage]
  );

  return (
    <div className="sbx-ops sbx-ops-wide sbx-fade-in">
      <div className="sbx-ops-inner" style={{ maxWidth: "100rem" }}>
        <div className="sbx-header sbx-card--static">
          <div>
            <AnalyticsNav />
            <p className="sbx-eyebrow mt-3">Seaboxx Analytics</p>
            <h1 className="sbx-title">Import Centre</h1>
            <p className="sbx-subtitle">
              Parse, analyse duplicates, then import safely into Analytics
              collections only.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ImportToolbar
              mode={engine.mode}
              onModeChange={engine.setMode}
              onRefresh={() => {
                engine.reset();
                void history.reload();
              }}
              onShowHistory={() => setShowHistory((v) => !v)}
            />
          </div>
        </div>

        <div className="sbx-card">
          {hasPreview && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={engine.busy || !canPersist}
                onClick={() => void engine.analyseOnly()}
                className="sbx-btn sbx-btn--primary"
                style={{ background: "#d97706" }}
              >
                Analyse Only
              </button>
              <button
                type="button"
                disabled={engine.busy || !canPersist}
                onClick={() => {
                  if (
                    !window.confirm(
                      "Import this file into Analytics? Duplicates will be skipped or updated — never recreated."
                    )
                  ) {
                    return;
                  }
                  void engine
                    .runImport()
                    .then(() => history.reload())
                    .catch(() => {
                      /* error surfaced via engine.actionErrorCode */
                    });
                }}
                className="sbx-btn sbx-btn--primary"
              >
                Import
              </button>
              <button
                type="button"
                disabled={!engine.busy}
                onClick={engine.cancel}
                className="sbx-btn sbx-btn--secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                className="sbx-btn sbx-btn--ghost"
              >
                Import History
              </button>
            </div>
          )}
          {engine.mode === ANALYTICS_IMPORT_MODES.rebuild && (
            <p className="mt-3 text-xs text-amber-700">
              Rebuild mode is reserved (architecture only) — not available yet.
            </p>
          )}
        </div>

        {!hasPreview && engine.state.stage === "idle" && !engine.busy && (
          <EmptyImportState />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {SOURCES.map((source) => (
            <ImportCard
              key={source}
              sourceType={source}
              status={cardStatus(source)}
              busy={engine.busy}
              previewEnabled={
                engine.state.parserResult?.importType === source &&
                engine.state.stage === "previewReady"
              }
              onUpload={onUpload}
              onPreview={() => engine.setShowPreview(true)}
            />
          ))}
        </div>

        <ImportProgress
          visible={engine.busy || engine.state.stage !== "idle"}
          percent={engine.state.progressPercent}
          label={engine.state.progressLabel || "Working…"}
        />

        <ImportErrorState
          code={errorCode}
          detail={errorDetail}
          onDismiss={() => {
            engine.clearActionError();
            engine.reset();
          }}
        />

        <ValidationSummary validation={engine.state.validation} />

        {engine.showPreview && engine.state.parserResult && (
          <>
            <ParserPreviewPanel result={engine.state.parserResult} />
            <ParserStatistics stats={engine.state.parserResult.statistics} />
            <ParserPreviewTable
              rows={engine.state.parserResult.previewRows}
              fields={mappedFields}
            />
          </>
        )}

        {engine.dryRun && <DryRunSummary result={engine.dryRun} />}
        {engine.importResult && !engine.importResult.dryRun && (
          <ImportResultSummary result={engine.importResult} />
        )}

        {showHistory && (
          <ImportHistoryTable
            entries={history.entries}
            loading={history.loading}
          />
        )}

        {engine.showSuccess && engine.importResult && (
          <ImportSuccessDialog
            result={engine.importResult}
            onClose={() => engine.setShowSuccess(false)}
          />
        )}
      </div>
    </div>
  );
}
