/**
 * Saved reports / templates / recent history hook (Sprint A8).
 */

import { useCallback, useEffect, useState } from "react";
import type { ReportDefinition } from "../models/reports/ReportDefinition";
import type { SavedReport } from "../models/reports/SavedReport";
import {
  clearReportHistory,
  deleteSavedReport,
  duplicateSavedReport,
  listReportHistory,
  listSavedReports,
  renameSavedReport,
  saveReport,
  toggleFavouriteSavedReport,
  type ReportHistoryEntry,
} from "../services/reports/reportHistoryService";
import {
  listReportTemplates,
  type ReportTemplate,
} from "../services/reports/reportTemplateService";

export function useSavedReports() {
  const [saved, setSaved] = useState<SavedReport[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [recent, setRecent] = useState<ReportHistoryEntry[]>([]);

  const refresh = useCallback(() => {
    setSaved(listSavedReports());
    setTemplates(listReportTemplates());
    setRecent(listReportHistory());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = useCallback(
    (name: string, definition: ReportDefinition, existingId?: string) => {
      const row = saveReport(name, definition, existingId);
      refresh();
      return row;
    },
    [refresh]
  );

  const rename = useCallback(
    (id: string, name: string) => {
      renameSavedReport(id, name);
      refresh();
    },
    [refresh]
  );

  const duplicate = useCallback(
    (id: string) => {
      duplicateSavedReport(id);
      refresh();
    },
    [refresh]
  );

  const remove = useCallback(
    (id: string) => {
      deleteSavedReport(id);
      refresh();
    },
    [refresh]
  );

  const toggleFavourite = useCallback(
    (id: string) => {
      toggleFavouriteSavedReport(id);
      refresh();
    },
    [refresh]
  );

  const clearRecent = useCallback(() => {
    clearReportHistory();
    refresh();
  }, [refresh]);

  return {
    saved,
    templates,
    recent,
    refresh,
    save,
    rename,
    duplicate,
    remove,
    toggleFavourite,
    clearRecent,
  };
}
