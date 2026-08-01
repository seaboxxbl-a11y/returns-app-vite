/**
 * useImportEngine — parse, analyse (dry run), import (Sprint A4).
 */

import { useCallback, useRef, useState } from "react";
import type { AnalyticsImportMode } from "../config/importModes";
import { ANALYTICS_IMPORT_MODES } from "../config/importModes";
import type { AnalyticsImportSourceType } from "../models/import";
import type { ImportResult } from "../models/import/ImportResult";
import {
  createIdleEngineState,
  runParsePreviewWorkflow,
  type ImportEngineState,
} from "../services/import/importEngine";
import {
  analyseImport,
  commitImport,
} from "../services/import/smartImportEngine";

export function useImportEngine() {
  const [state, setState] = useState<ImportEngineState>(createIdleEngineState);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<AnalyticsImportMode>(
    ANALYTICS_IMPORT_MODES.initial
  );
  const [showPreview, setShowPreview] = useState(false);
  const [dryRun, setDryRun] = useState<ImportResult | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(createIdleEngineState());
    setBusy(false);
    setShowPreview(false);
    setDryRun(null);
    setImportResult(null);
    setShowSuccess(false);
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setBusy(false);
  }, []);

  const startParse = useCallback(
    async (sourceType: AnalyticsImportSourceType, file: File) => {
      setBusy(true);
      setShowPreview(false);
      setDryRun(null);
      setImportResult(null);
      setShowSuccess(false);
      const result = await runParsePreviewWorkflow(
        sourceType,
        file,
        mode,
        (next) => setState(next)
      );
      setState(result);
      setBusy(false);
      if (result.stage === "previewReady") setShowPreview(true);
      return result;
    },
    [mode]
  );

  const analyseOnly = useCallback(async () => {
    if (!state.parserResult) return null;
    if (mode === ANALYTICS_IMPORT_MODES.rebuild) {
      const blocked = await analyseImport(state.parserResult, mode);
      setDryRun(blocked);
      return blocked;
    }
    setBusy(true);
    try {
      const result = await analyseImport(state.parserResult, mode, (p) => {
        setState((prev) => ({
          ...prev,
          progressPercent: p.percent,
          progressLabel: p.detail ? `${p.phase} (${p.detail})` : p.phase,
        }));
      });
      setDryRun(result);
      return result;
    } finally {
      setBusy(false);
    }
  }, [state.parserResult, mode]);

  const runImport = useCallback(async () => {
    if (!state.parserResult) return null;
    if (mode === ANALYTICS_IMPORT_MODES.rebuild) {
      throw new Error("Rebuild mode is not implemented.");
    }
    setBusy(true);
    abortRef.current = new AbortController();
    try {
      const result = await commitImport(state.parserResult, mode, {
        signal: abortRef.current.signal,
        onProgress: (p) => {
          setState((prev) => ({
            ...prev,
            progressPercent: p.percent,
            progressLabel: p.detail ? `${p.phase} (${p.detail})` : p.phase,
          }));
        },
      });
      setImportResult(result);
      setDryRun(result);
      setShowSuccess(true);
      return result;
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }, [state.parserResult, mode]);

  return {
    state,
    busy,
    mode,
    setMode,
    reset,
    cancel,
    showPreview,
    setShowPreview,
    dryRun,
    importResult,
    showSuccess,
    setShowSuccess,
    startParse,
    analyseOnly,
    runImport,
    startPlaceholderImport: startParse,
  };
}
