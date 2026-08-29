/**
 * Internal Supplier Payment navigation — single module, multiple sections.
 */

import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";

const LINKS: { to: string; labelKey: string; exact?: boolean }[] = [
  {
    to: "/supplier-payment",
    labelKey: "supplierPayment.nav.overview",
    exact: true,
  },
  {
    to: "/supplier-payment/suppliers",
    labelKey: "supplierPayment.nav.suppliers",
  },
  {
    to: "/supplier-payment/invoices",
    labelKey: "supplierPayment.nav.invoices",
  },
  {
    to: "/supplier-payment/payments",
    labelKey: "supplierPayment.nav.payments",
  },
  {
    to: "/supplier-payment/documents",
    labelKey: "supplierPayment.nav.documents",
  },
];

export default function SupplierPaymentNav() {
  const { t } = useTranslation();
  const loc = useLocation();

  return (
    <nav className="ax-nav-grid" aria-label={t("supplierPayment.nav.ariaLabel")}>
      {LINKS.map((link) => {
        const active = link.exact
          ? loc.pathname === link.to
          : link.to === "/supplier-payment/invoices"
            ? loc.pathname === link.to ||
              loc.pathname.startsWith(`${link.to}/`)
            : loc.pathname === link.to || loc.pathname.startsWith(`${link.to}/`);
        return (
          <Link
            key={link.to}
            to={link.to}
            className={`ax-nav-card${active ? " ax-nav-card--active" : ""}`}
          >
            {t(link.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
