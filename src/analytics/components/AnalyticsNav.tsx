/**
 * Minimal Analytics navigation — existing pages only (V1).
 * Links are hidden when the matching platformPermissions flag is false.
 */

import { Link, useLocation } from "react-router-dom";
import { usePlatformPermissions } from "../../platform/PlatformPermissionsContext";
import type { PlatformPermissionName } from "../../utils/platformPermissions";

const LINKS: {
  to: string;
  label: string;
  permission: PlatformPermissionName;
}[] = [
  {
    to: "/analytics/executive",
    label: "Executive",
    permission: "executiveDashboard",
  },
  {
    to: "/analytics/executive-sales",
    label: "Sales Intel",
    permission: "executiveDashboard",
  },
  {
    to: "/analytics/customers",
    label: "Customers",
    permission: "analytics",
  },
  {
    to: "/analytics/customer-comparison",
    label: "Customer Comparison",
    permission: "analytics",
  },
  {
    to: "/analytics/products",
    label: "Products & Suppliers",
    permission: "analytics",
  },
  {
    to: "/analytics/import-centre",
    label: "Import Centre",
    permission: "analyticsImport",
  },
  {
    to: "/analytics/data-quality",
    label: "Data Quality",
    permission: "analytics",
  },
  {
    to: "/analytics/comparison-studio",
    label: "Comparison",
    permission: "comparisonStudio",
  },
  {
    to: "/analytics/reports",
    label: "Reports",
    permission: "reportBuilder",
  },
];

type Props = {
  compact?: boolean;
};

export default function AnalyticsNav({ compact = false }: Props) {
  const loc = useLocation();
  const { can, loading } = usePlatformPermissions();

  if (loading) return null;

  const visible = LINKS.filter((l) => can(l.permission));
  if (visible.length === 0) return null;

  return (
    <nav
      className={
        compact
          ? "ax-workspace-nav-scroll flex gap-1 overflow-x-auto pb-0.5"
          : "flex flex-wrap gap-1.5"
      }
    >
      {visible.map((l) => {
        const active =
          loc.pathname === l.to ||
          (l.to !== "/analytics/executive" &&
            loc.pathname.startsWith(l.to));
        return (
          <Link
            key={l.to}
            to={l.to}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition min-h-9 inline-flex items-center ${
              active
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                : "bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
