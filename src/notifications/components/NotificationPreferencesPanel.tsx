import type { NotificationType, NotificationSource } from "../models/NotificationTypes";
import { useNotificationPreferences } from "../hooks/useWorkflowRules";
import {
  NOTIFICATION_SOURCE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "../utils/labels";

export default function NotificationPreferencesPanel() {
  const { prefs, save } = useNotificationPreferences("default");

  return (
    <div className="ntf-card space-y-3">
      <h3 className="text-sm font-semibold text-slate-100">Preferences</h3>
      <p className="text-xs text-slate-500">
        Per user · per type · per module · future Email / WhatsApp / SMS
      </p>

      <label className="flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          checked={prefs.muted}
          onChange={(e) => save({ ...prefs, muted: e.target.checked })}
        />
        Mute all in-app notifications
      </label>

      <div>
        <span className="ntf-label">Default channels</span>
        <div className="flex flex-wrap gap-3 text-xs text-slate-300">
          {(["inApp", "email", "whatsapp", "sms"] as const).map((key) => (
            <label key={key} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={prefs.defaultChannels[key]}
                disabled={key !== "inApp"}
                onChange={(e) =>
                  save({
                    ...prefs,
                    defaultChannels: {
                      ...prefs.defaultChannels,
                      [key]: e.target.checked,
                    },
                  })
                }
              />
              {key}
              {key !== "inApp" ? " (future)" : ""}
            </label>
          ))}
        </div>
      </div>

      <div>
        <span className="ntf-label">By type (in-app)</span>
        <div className="grid gap-1 sm:grid-cols-2">
          {(Object.keys(NOTIFICATION_TYPE_LABELS) as NotificationType[]).map((t) => {
            const channel = prefs.byType[t] ?? prefs.defaultChannels;
            return (
              <label key={t} className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={channel.inApp}
                  onChange={(e) =>
                    save({
                      ...prefs,
                      byType: {
                        ...prefs.byType,
                        [t]: { ...channel, inApp: e.target.checked },
                      },
                    })
                  }
                />
                {NOTIFICATION_TYPE_LABELS[t]}
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <span className="ntf-label">Sample module prefs</span>
        <div className="grid gap-1 sm:grid-cols-2">
          {(
            ["payments", "creditControl", "analytics", "exports"] as NotificationSource[]
          ).map((s) => {
            const channel = prefs.bySource[s] ?? prefs.defaultChannels;
            return (
              <label key={s} className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={channel.inApp}
                  onChange={(e) =>
                    save({
                      ...prefs,
                      bySource: {
                        ...prefs.bySource,
                        [s]: { ...channel, inApp: e.target.checked },
                      },
                    })
                  }
                />
                {NOTIFICATION_SOURCE_LABELS[s]}
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
