/**
 * Reminder Engine hooks (Sprint 8).
 * Settings load/save; live reminders computed in memory.
 */

import { useCallback, useEffect, useState } from "react";
import {
  countRemindersToday,
  getDefaultReminderSettings,
  loadReminderSettings,
  saveReminderSettings,
  type ReminderSettingsInput,
} from "../services/reminderService";
import type { CustomerReminderSettings } from "../types/reminders";

/**
 * Load / save reminder settings for one Client Code.
 */
export function useCustomerReminderSettings(clientCode: string): {
  settings: CustomerReminderSettings | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  save: (input: ReminderSettingsInput) => Promise<void>;
  restoreDefaults: () => Promise<void>;
  reload: () => void;
} {
  const [settings, setSettings] = useState<CustomerReminderSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!clientCode.trim()) {
      setSettings(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const s = await loadReminderSettings(clientCode);
        if (!cancelled) setSettings(s);
      } catch (e) {
        if (!cancelled) {
          setSettings(getDefaultReminderSettings(clientCode));
          setError(
            e instanceof Error ? e.message : "Failed to load reminder settings."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientCode, tick]);

  const save = useCallback(
    async (input: ReminderSettingsInput) => {
      setSaving(true);
      setError(null);
      try {
        const saved = await saveReminderSettings(clientCode, input);
        setSettings(saved);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Failed to save reminder settings."
        );
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [clientCode]
  );

  const restoreDefaults = useCallback(async () => {
    const defaults = getDefaultReminderSettings(clientCode);
    await save({
      enabled: defaults.enabled,
      beforeDueDays: defaults.beforeDueDays,
      before60Days: defaults.before60Days,
      before90Days: defaults.before90Days,
    });
  }, [clientCode, save]);

  return {
    settings,
    loading,
    saving,
    error,
    save,
    restoreDefaults,
    reload: () => setTick((n) => n + 1),
  };
}

/**
 * Live count of reminders due today (read-only engine).
 */
export function useReminderEngine(): {
  remindersTodayCount: number;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const [remindersTodayCount, setRemindersTodayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const n = await countRemindersToday();
        if (!cancelled) setRemindersTodayCount(n);
      } catch (e) {
        if (!cancelled) {
          setRemindersTodayCount(0);
          setError(
            e instanceof Error ? e.message : "Failed to run reminder engine."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return {
    remindersTodayCount,
    loading,
    error,
    reload: () => setTick((n) => n + 1),
  };
}
