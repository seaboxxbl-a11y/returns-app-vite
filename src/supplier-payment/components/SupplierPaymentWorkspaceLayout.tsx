/**
 * Supplier Payment workspace shell — reuses Analytics workspace layout patterns.
 */

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import SupplierPaymentNav from "./SupplierPaymentNav";
import "../../analytics/components/executive/executive.css";
import "../supplier-payment.css";

type Props = {
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  children: ReactNode;
  className?: string;
};

export default function SupplierPaymentWorkspaceLayout({
  title,
  subtitle,
  toolbar,
  children,
  className = "",
}: Props) {
  const { t } = useTranslation();

  return (
    <div
      className={`ax-workspace ax-workspace--light sp-workspace ${className}`.trim()}
      data-supplier-payment-workspace
    >
      <div className="ax-workspace-inner sp-workspace-inner">
        <header className="ax-workspace-header">
          <div className="ax-workspace-header-top">
            <Link to="/returns" className="ax-workspace-back">
              ← {t("supplierPayment.backToDashboard")}
            </Link>
            {toolbar ? (
              <div className="ax-workspace-toolbar">{toolbar}</div>
            ) : null}
          </div>
          <div className="ax-workspace-title-block">
            <p className="ax-workspace-eyebrow">{t("supplierPayment.moduleName")}</p>
            <h1 className="ax-workspace-title">{title}</h1>
            {subtitle ? (
              <p className="ax-workspace-subtitle">{subtitle}</p>
            ) : null}
          </div>
          <nav className="ax-workspace-nav" aria-label={t("supplierPayment.nav.ariaLabel")}>
            <SupplierPaymentNav />
          </nav>
        </header>

        <main className="ax-workspace-main">{children}</main>
      </div>
    </div>
  );
}
