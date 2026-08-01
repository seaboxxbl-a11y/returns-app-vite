/**
 * Seaboxx Platform Executive Dashboard (Sprint C4).
 * READ-ONLY. Aggregates existing services + platform activity.
 */

export type * from "./models";
export {
  loadExecutiveDashboardSnapshot,
  DASHBOARD_NAV_LINKS,
} from "./services/dashboardAggregator";
export { buildDashboardCharts } from "./services/dashboardChartsBuilder";
export {
  computePaymentMetrics,
  type PaymentDoc,
} from "./services/paymentMetrics";
export {
  computeDeliveryMetrics,
  type DeliveryDoc,
} from "./services/deliveryMetrics";
export {
  computeReturnsMetrics,
  type ReturnDoc,
} from "./services/returnsMetrics";
export * from "./hooks";
export {
  default as DashboardSummaryCards,
} from "./components/DashboardSummaryCards";
export { default as DashboardCharts } from "./components/DashboardCharts";
export { default as DashboardAlerts } from "./components/DashboardAlerts";
export {
  default as DashboardRecentActivity,
} from "./components/DashboardRecentActivity";
export { default as DashboardWidgets } from "./components/DashboardWidgets";
export { default as DashboardPage } from "./pages/DashboardPage";
