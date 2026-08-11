/**
 * Full-screen Customs workspace — reuses Deliveries logistics shell (fixed overlay).
 * Presentation only; CustomsTab business logic is unchanged.
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../i18n/LanguageProvider";
import "../deliveries/deliveries-workspace.css";

type Props = {
  children: ReactNode;
};

export default function CustomsWorkspaceShell({ children }: Props) {
  const { t } = useTranslation();

  return (
    <div className="dlv-workspace" data-customs-workspace>
      <div className="dlv-workspace-inner">
        <header>
          <div className="dlv-workspace-header-top">
            <Link to="/dashboard" className="dlv-workspace-back">
              ← {t("customsWorkspace.backToDashboard")}
            </Link>
          </div>
          <div>
            <p className="dlv-workspace-eyebrow">{t("customsWorkspace.moduleName")}</p>
            <h1 className="dlv-workspace-title">{t("customsWorkspace.title")}</h1>
            <p className="dlv-workspace-subtitle">{t("customsWorkspace.subtitle")}</p>
          </div>
        </header>
        <div
          className="dlv-workspace-body"
          style={{ flexDirection: "column" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
