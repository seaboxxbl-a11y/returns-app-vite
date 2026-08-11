/**
 * Minimal Analytics navigation — existing pages only (V1).
 * Links are hidden when the matching platformPermissions flag is false.
 */

import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import { usePlatformPermissions } from "../../platform/PlatformPermissionsContext";
import type { PlatformPermissionName } from "../../utils/platformPermissions";

const LINKS: {
  to: string;
  labelKey: string;
  permission: PlatformPermissionName;
}[] = [
  {
    to: "/analytics/executive",
    labelKey: "analytics.nav.executive",
    permission: "executiveDashboard",
  },
  {
    to: "/analytics/executive-sales",
    labelKey: "analytics.nav.salesIntel",
    permission: "executiveDashboard",
  },
  {
    to: "/analytics/customers",
    labelKey: "analytics.nav.customers",
    permission: "analytics",
  },
  {
    to: "/analytics/customer-comparison",
    labelKey: "analytics.nav.customerComparison",
    permission: "analytics",
  },
  {
    to: "/analytics/products",
    labelKey: "analytics.nav.products",
    permission: "analytics",
  },
  {
    to: "/analytics/import-centre",
    labelKey: "analytics.nav.importCentre",
    permission: "analyticsImport",
  },
  {
    to: "/analytics/seaboxx-ai",
    labelKey: "analytics.nav.seaboxxAi",
    permission: "analytics",
  },
];

type Props = {
  compact?: boolean;
};

export default function AnalyticsNav({ compact: _compact = false }: Props) {
  const { t } = useTranslation();
  const loc = useLocation();
  const { can, loading } = usePlatformPermissions();

  if (loading) return null;

  const visible = LINKS.filter((l) => can(l.permission));
  if (visible.length === 0) return null;

  return (
    <nav className="ax-nav-grid" aria-label="Analytics sections">
      {visible.map((link) => {
        const active =
          loc.pathname === link.to ||
          (link.to === "/analytics/seaboxx-ai" &&
            loc.pathname === "/analytics/insights") ||
          (link.to !== "/analytics/executive" &&
            loc.pathname.startsWith(link.to));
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
