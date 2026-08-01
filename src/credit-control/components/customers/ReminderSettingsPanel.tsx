/**
 * Reminder Settings panel — writes ONLY cc_customerReminderSettings.
 */

import { useEffect, useState } from "react";
import { useCustomerReminderSettings } from "../../hooks/useReminderEngine";
import {
  REMINDER_DAY_MAX,
  REMINDER_DAY_MIN,
} from "../../types/reminders";

type ReminderSettingsPanelProps = {
  clientCode: string;
};

export default function ReminderSettingsPanel({
  clientCode,
}: ReminderSettingsPanelProps) {
  const { settings, loading, saving, error, save, restoreDefaults } =
    useCustomerReminderSettings(clientCode);

  const [enabled, setEnabled] = useState(true);
  const [beforeDueDays, setBeforeDueDays] = useState(7);
  const [before60Days, setBefore60Days] = useState(10);
  const [before90Days, setBefore90Days] = useState(15);
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setEnabled(settings.enabled);
    setBeforeDueDays(settings.beforeDueDays);
    setBefore60Days(settings.before60Days);
    setBefore90Days(settings.before90Days);
  }, [settings]);

  if (!clientCode.trim()) {
    return (
      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-gray-900">
          Reminder Settings
        </h2>
        <p className="mt-2 text-sm text-gray-500">
          Client Code is required before reminder settings can be saved.
        </p>
      </section>
    );
  }

  const handleSave = async () => {
    setLocalError(null);
    setSavedMsg(null);
    try {
      await save({
        enabled,
        beforeDueDays,
        before60Days,
        before90Days,
      });
      setSavedMsg("Reminder settings saved.");
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Save failed.");
    }
  };

  const handleRestore = async () => {
    setLocalError(null);
    setSavedMsg(null);
    try {
      await restoreDefaults();
      setSavedMsg("Defaults restored and saved.");
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Restore failed.");
    }
  };

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">Reminder Settings</h2>
      <p className="mt-1 text-xs text-gray-500">
        Stored in <code className="text-xs">cc_customerReminderSettings</code>{" "}
        (document id = Client Code). Does not modify invoices.
        {settings?.isDefault ? " Using virtual defaults until saved." : ""}
      </p>

      {loading && (
        <p className="mt-3 text-sm text-gray-500">Loading settings…</p>
      )}

      {!loading && (
        <div className="mt-4 space-y-4">
          <label className="flex items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            Enable Reminders
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="text-gray-500">Reminder before Due Date</span>
              <input
                type="number"
                min={REMINDER_DAY_MIN}
                max={REMINDER_DAY_MAX}
                value={beforeDueDays}
                onChange={(e) => setBeforeDueDays(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
              <span className="mt-0.5 block text-xs text-gray-400">
                Days ({REMINDER_DAY_MIN}–{REMINDER_DAY_MAX})
              </span>
            </label>
            <label className="block text-sm">
              <span className="text-gray-500">Reminder before 60 Days</span>
              <input
                type="number"
                min={REMINDER_DAY_MIN}
                max={REMINDER_DAY_MAX}
                value={before60Days}
                onChange={(e) => setBefore60Days(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
              <span className="mt-0.5 block text-xs text-gray-400">
                Days before 60-day milestone
              </span>
            </label>
            <label className="block text-sm">
              <span className="text-gray-500">Reminder before 90 Days</span>
              <input
                type="number"
                min={REMINDER_DAY_MIN}
                max={REMINDER_DAY_MAX}
                value={before90Days}
                onChange={(e) => setBefore90Days(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
              <span className="mt-0.5 block text-xs text-gray-400">
                Days before 90-day milestone
              </span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRestore()}
              className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 disabled:opacity-60"
            >
              Restore Defaults
            </button>
          </div>

          {(localError || error) && (
            <p className="text-sm text-red-700">{localError || error}</p>
          )}
          {savedMsg && <p className="text-sm text-green-800">{savedMsg}</p>}
        </div>
      )}
    </section>
  );
}
