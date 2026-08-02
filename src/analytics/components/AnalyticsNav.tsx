/**
 * Minimal Analytics navigation — existing pages only (V1).
 */

import { Link, useLocation } from "react-router-dom";

const LINKS: { to: string; label: string }[] = [
  { to: "/analytics/executive", label: "Executive" },
  { to: "/analytics/customers", label: "Customers" },
  { to: "/analytics/products", label: "Products & Suppliers" },
  { to: "/analytics/import-centre", label: "Import Centre" },
  { to: "/analytics/data-quality", label: "Data Quality" },
  { to: "/analytics/comparison-studio", label: "Comparison" },
  { to: "/analytics/reports", label: "Reports" },
];

export default function AnalyticsNav() {
  const loc = useLocation();
  return (
    <nav className="flex flex-wrap gap-1.5">
      {LINKS.map((l) => {
        const active =
          loc.pathname === l.to ||
          (l.to !== "/analytics/executive" &&
            loc.pathname.startsWith(l.to));
        return (
          <Link
            key={l.to}
            to={l.to}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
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
