/**
 * DashboardMetrics facade (Sprint C4).
 * Re-exports snapshot loader + nav links + metric types.
 */

export {
  loadExecutiveDashboardSnapshot,
  DASHBOARD_NAV_LINKS,
} from "./services/dashboardAggregator";
export type * from "./models/DashboardMetrics";
