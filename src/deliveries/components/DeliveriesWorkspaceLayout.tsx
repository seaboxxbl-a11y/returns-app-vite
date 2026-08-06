import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import "../deliveries-workspace.css";

type Props = {
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  children: ReactNode;
};

export default function DeliveriesWorkspaceLayout({
  title,
  subtitle,
  toolbar,
  children,
}: Props) {
  const { t } = useTranslation();

  return (
    <div className="dlv-workspace" data-deliveries-workspace>
      <div className="dlv-workspace-inner">
        <header>
          <div className="dlv-workspace-header-top">
            <Link to="/returns" className="dlv-workspace-back">
              ← {t("deliveries.backToDashboard")}
            </Link>
            {toolbar}
          </div>
          <div>
            <p className="dlv-workspace-eyebrow">{t("deliveries.moduleName")}</p>
            <h1 className="dlv-workspace-title">{title}</h1>
            {subtitle ? (
              <p className="dlv-workspace-subtitle">{subtitle}</p>
            ) : null}
          </div>
        </header>
        <div className="dlv-workspace-body">{children}</div>
      </div>
    </div>
  );
}
