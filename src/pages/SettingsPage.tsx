/**
 * Application settings — language preference (i18n).
 */

import { useState } from "react";
import { useTranslation } from "../i18n/LanguageProvider";
import type { AppLanguage } from "../i18n/types";

export default function SettingsPage() {
  const { t, language, setLanguage, supportedLanguages } = useTranslation();
  const [saved, setSaved] = useState(false);

  const onSelect = (code: AppLanguage) => {
    setLanguage(code);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <p className="sbx-eyebrow">Seaboxx</p>
        <h1 className="sbx-title">{t("settings.title")}</h1>
        <p className="sbx-subtitle">{t("settings.subtitle")}</p>
      </div>

      <section className="sbx-card space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-800">
            {t("settings.language")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{t("settings.languageHint")}</p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {supportedLanguages.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                language === lang.code
                  ? "border-cyan-500 bg-cyan-50 text-cyan-900 ring-1 ring-cyan-400/50"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
              aria-pressed={language === lang.code}
              onClick={() => onSelect(lang.code)}
            >
              {lang.flag} {lang.label}
            </button>
          ))}
        </div>

        {saved && (
          <p className="text-sm text-emerald-600" role="status">
            {t("settings.saved")}
          </p>
        )}
      </section>

      <section className="sbx-card space-y-3 opacity-70">
        {(
          [
            ["settings.theme", "settings.themeHint"],
            ["settings.notifications", "settings.notificationsHint"],
            ["settings.dateFormat", "settings.dateFormatHint"],
            ["settings.currency", "settings.currencyHint"],
            ["settings.profile", "settings.profileHint"],
          ] as const
        ).map(([titleKey, hintKey]) => (
          <div
            key={titleKey}
            className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
          >
            <div>
              <p className="text-sm font-medium text-slate-700">{t(titleKey)}</p>
              <p className="text-xs text-slate-400">{t(hintKey)}</p>
            </div>
            <span className="text-xs text-slate-400">{t("common.comingSoon")}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
