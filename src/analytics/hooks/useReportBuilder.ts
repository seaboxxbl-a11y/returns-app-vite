/**
 * Report Builder state hook (Sprint A8).
 */

import { useCallback, useEffect, useState } from "react";
import {
  createEmptyReportDefinition,
  type ReportDefinition,
} from "../models/reports/ReportDefinition";
import type {
  ReportExportModel,
  ReportResult,
  ReportValidationIssue,
} from "../models/reports/ReportResult";
import {
  runReportBuilder,
  toExportModel,
  validateReportDefinition,
} from "../services/reports/reportBuilderService";
import { cloneReportDefinition } from "../services/reports/reportSerializer";

export function useReportBuilder(initial?: ReportDefinition) {
  const [draft, setDraft] = useState<ReportDefinition>(
    () => initial ?? createEmptyReportDefinition()
  );
  const [result, setResult] = useState<ReportResult | null>(null);
  const [exportModel, setExportModel] = useState<ReportExportModel | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ReportValidationIssue[]>([]);
  const [page, setPage] = useState(1);

  const updateDraft = useCallback((patch: Partial<ReportDefinition>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceDraft = useCallback((next: ReportDefinition) => {
    setDraft(cloneReportDefinition(next));
    setIssues([]);
    setError(null);
    setPage(1);
  }, []);

  const resetDraft = useCallback(() => {
    setDraft(createEmptyReportDefinition());
    setResult(null);
    setExportModel(null);
    setIssues([]);
    setError(null);
    setPage(1);
  }, []);

  const run = useCallback(
    async (definition?: ReportDefinition) => {
      const payload = definition ?? draft;
      const validation = validateReportDefinition(payload);
      setIssues(validation.issues);
      if (!validation.ok) {
        setError(validation.issues.map((i) => i.message).join(" "));
        return null;
      }
      setLoading(true);
      setError(null);
      try {
        const bundle = await runReportBuilder(payload);
        setResult(bundle);
        setExportModel(toExportModel(bundle));
        setPage(1);
        return bundle;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        setResult(null);
        setExportModel(null);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [draft]
  );

  useEffect(() => {
    void run(draft);
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    draft,
    setDraft,
    updateDraft,
    replaceDraft,
    resetDraft,
    result,
    exportModel,
    loading,
    error,
    issues,
    page,
    setPage,
    run,
  };
}
