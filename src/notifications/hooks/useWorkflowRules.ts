/**
 * Workflow rules + preferences hooks (Sprint A13).
 */

import { useCallback, useEffect, useState } from "react";
import type {
  NotificationPreferences,
  WorkflowRule,
} from "../models/NotificationTypes";
import {
  getPreferences,
  listWorkflowRules,
  toggleWorkflowRule,
  updatePreferences,
} from "../services/notificationService";

export function useWorkflowRules() {
  const [rules, setRules] = useState<WorkflowRule[]>([]);

  const refresh = useCallback(() => {
    setRules(listWorkflowRules());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    rules,
    refresh,
    toggle: (id: string) => {
      toggleWorkflowRule(id);
      refresh();
    },
  };
}

export function useNotificationPreferences(userId = "default") {
  const [prefs, setPrefs] = useState<NotificationPreferences>(() =>
    getPreferences(userId)
  );

  const save = useCallback(
    (next: NotificationPreferences) => {
      const saved = updatePreferences({ ...next, userId });
      setPrefs(saved);
    },
    [userId]
  );

  return { prefs, setPrefs, save };
}
