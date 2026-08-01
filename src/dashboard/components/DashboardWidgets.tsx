/**
 * Quick navigation + section chrome (Sprint C4).
 */

import { Link } from "react-router-dom";
import type { DashboardNavLink } from "../models/DashboardMetrics";
import { DASHBOARD_NAV_LINKS } from "../services/dashboardAggregator";

type Props = {
  links?: DashboardNavLink[];
};

export default function DashboardWidgets({ links = DASHBOARD_NAV_LINKS }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <Link key={l.id} to={l.href} className="sbx-platform-btn-ghost">
          {l.label}
        </Link>
      ))}
    </div>
  );
}
