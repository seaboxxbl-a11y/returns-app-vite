import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Routes, Route } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase/firebaseConfig";

import RouteProgressBar from "./components/RouteProgressBar";
import Dashboard from "./pages/Dashboard";
import DeliveriesV2 from "./pages/DeliveriesV2";
import DeliveriesV3 from "./pages/DeliveriesV3";
import DeliveryDashboardGate from "./pages/DeliveryDashboardGate";
import Login from "./pages/Login";
import SupplierLedgerPage from "./pages/supplier-ledger/SupplierLedgerPage";
import SupplierDetailPage from "./pages/supplier-ledger/SupplierDetailPage";
import CreditControlPage from "./credit-control/pages/CreditControlPage";
import CustomersPage from "./credit-control/pages/CustomersPage";
import ImportCentrePage from "./credit-control/pages/ImportCentrePage";
import GlobalSearchHost from "./search/components/GlobalSearchHost";
import { startNotificationSubscriber } from "./notifications/services/notificationSubscriber";
import { startActivityTimelineSubscriber } from "./activity/services/activityTimelineSubscriber";
import { startFirestoreAuditTrailListener } from "./audit/services/firestoreAuditTrail";
import { PlatformPermissionsProvider } from "./platform/PlatformPermissionsContext";
import RequirePlatformPermission from "./platform/RequirePlatformPermission";
import HomeRedirect from "./platform/HomeRedirect";
import AppShell from "./layout/AppShell";

import RouteFallback from "./ui/components/RouteFallback";
import SettingsPage from "./pages/SettingsPage";
import { useTranslation } from "./i18n/LanguageProvider";

const AccountantWorkbenchPage = lazy(
  () => import("./credit-control/pages/AccountantWorkbenchPage")
);
const ReportsPage = lazy(
  () => import("./credit-control/pages/ReportsPage")
);
const CustomerProfilePage = lazy(
  () => import("./credit-control/pages/CustomerProfilePage")
);
const AnalyticsImportCentrePage = lazy(
  () => import("./analytics/pages/ImportCentrePage")
);
const AnalyticsExecutiveDashboardPage = lazy(
  () => import("./analytics/pages/ExecutiveDashboardPage")
);
const AnalyticsExecutiveSalesIntelligencePage = lazy(
  () => import("./analytics/pages/ExecutiveSalesIntelligencePage")
);
const AnalyticsCustomersPage = lazy(
  () => import("./analytics/pages/CustomersPage")
);
const AnalyticsCustomerDetailPage = lazy(
  () => import("./analytics/pages/CustomerDetailPage")
);
const AnalyticsCustomerComparisonPage = lazy(
  () => import("./analytics/pages/CustomerComparisonPage")
);
const AnalyticsProductsPage = lazy(
  () => import("./analytics/pages/ProductsPage")
);
const AnalyticsDataQualityPage = lazy(
  () => import("./analytics/pages/DataQualityPage")
);
const AnalyticsComparisonStudioPage = lazy(
  () => import("./analytics/pages/ComparisonStudioPage")
);
const AnalyticsReportBuilderPage = lazy(
  () => import("./analytics/pages/ReportBuilderPage")
);
const AnalyticsInsightsPage = lazy(
  () => import("./analytics/pages/InsightsPage")
);
const SearchCentrePage = lazy(() => import("./search/pages/SearchCentrePage"));
const AuditTrailPage = lazy(() => import("./audit/pages/AuditTrailPage"));
const NotificationCentrePage = lazy(
  () => import("./notifications/pages/NotificationCentrePage")
);
const ActivityTimelinePage = lazy(
  () => import("./activity/pages/ActivityTimelinePage")
);
const ExecutiveDashboardPage = lazy(
  () => import("./dashboard/pages/DashboardPage")
);
const Customer360Page = lazy(
  () => import("./customer360/pages/Customer360Page")
);
const SupplierPaymentOverviewPage = lazy(
  () => import("./supplier-payment/pages/OverviewPage")
);
const SupplierPaymentSuppliersPage = lazy(
  () => import("./supplier-payment/pages/SuppliersPage")
);
const SupplierPaymentInvoicesPage = lazy(
  () => import("./supplier-payment/pages/InvoicesPage")
);
const SupplierPaymentPaymentsPage = lazy(
  () => import("./supplier-payment/pages/PaymentsPage")
);
const SupplierPaymentDocumentsPage = lazy(
  () => import("./supplier-payment/pages/DocumentsPage")
);
const SupplierPaymentSupplierDetailPage = lazy(
  () => import("./supplier-payment/pages/SupplierDetailPage")
);
const SupplierPaymentInvoiceDetailPage = lazy(
  () => import("./supplier-payment/pages/InvoiceDetailPage")
);
const SupplierPaymentPaymentDetailPage = lazy(
  () => import("./supplier-payment/pages/PaymentDetailPage")
);

function CcLazyFallback() {
  const { t } = useTranslation();
  return <RouteFallback label={t("common.loading")} />;
}

function App() {
  const { t } = useTranslation();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        startNotificationSubscriber();
        startActivityTimelineSubscriber();
        startFirestoreAuditTrailListener();
      }
    });

    return () => unsubscribe();
  }, []);

  if (loading) return <RouteFallback label={t("app.starting")} />;

  if (!user) return <Login />;

  return (
    <BrowserRouter>
      <PlatformPermissionsProvider>
        <RouteProgressBar />
        <GlobalSearchHost />
        <Suspense fallback={<CcLazyFallback />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<HomeRedirect />} />
              <Route
                path="/returns"
                element={
                  <RequirePlatformPermission permission="returns">
                    <Dashboard />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/payments"
                element={
                  <RequirePlatformPermission permission="payments">
                    <Dashboard />
                  </RequirePlatformPermission>
                }
              />
              <Route path="/customs" element={<Dashboard />} />
              <Route
                path="/pickup-dedouanement"
                element={
                  <RequirePlatformPermission permission="dedouanement">
                    <Dashboard />
                  </RequirePlatformPermission>
                }
              />

              <Route
                path="/dashboard"
                element={
                  <RequirePlatformPermission permission="deliveries">
                    <DeliveryDashboardGate />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/deliveries-v2"
                element={
                  <RequirePlatformPermission permission="deliveries">
                    <DeliveriesV2 />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/deliveries-v3"
                element={
                  <RequirePlatformPermission permission="deliveries">
                    <DeliveriesV3 />
                  </RequirePlatformPermission>
                }
              />
              <Route path="/supplier-ledger" element={<SupplierLedgerPage />} />
              <Route
                path="/supplier-ledger/:supplierId"
                element={<SupplierDetailPage />}
              />
              <Route
                path="/credit-control"
                element={
                  <RequirePlatformPermission permission="creditControl">
                    <CreditControlPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/credit-control/workbench"
                element={
                  <RequirePlatformPermission permission="accountantWorkbench">
                    <AccountantWorkbenchPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/credit-control/reports"
                element={
                  <RequirePlatformPermission permission="creditControl">
                    <ReportsPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/credit-control/customers"
                element={
                  <RequirePlatformPermission permission="creditControl">
                    <CustomersPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/credit-control/customers/:customerId"
                element={
                  <RequirePlatformPermission permission="creditControl">
                    <CustomerProfilePage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/credit-control/import-centre"
                element={
                  <RequirePlatformPermission permission="creditImport">
                    <ImportCentrePage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics"
                element={
                  <RequirePlatformPermission permission="executiveDashboard">
                    <AnalyticsExecutiveDashboardPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/executive"
                element={
                  <RequirePlatformPermission permission="executiveDashboard">
                    <AnalyticsExecutiveDashboardPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/executive-sales"
                element={
                  <RequirePlatformPermission permission="executiveDashboard">
                    <AnalyticsExecutiveSalesIntelligencePage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/customers"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsCustomersPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/customers/:customerId"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsCustomerDetailPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/customer-comparison"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsCustomerComparisonPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/products"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsProductsPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/suppliers"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsProductsPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/data-quality"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsDataQualityPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/import-centre"
                element={
                  <RequirePlatformPermission permission="analyticsImport">
                    <AnalyticsImportCentrePage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/comparison-studio"
                element={
                  <RequirePlatformPermission permission="comparisonStudio">
                    <AnalyticsComparisonStudioPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/reports"
                element={
                  <RequirePlatformPermission permission="reportBuilder">
                    <AnalyticsReportBuilderPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/seaboxx-ai"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsInsightsPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/analytics/insights"
                element={
                  <RequirePlatformPermission permission="analytics">
                    <AnalyticsInsightsPage />
                  </RequirePlatformPermission>
                }
              />
              <Route path="/search" element={<SearchCentrePage />} />
              <Route
                path="/audit"
                element={
                  <RequirePlatformPermission permission="auditTrail">
                    <AuditTrailPage />
                  </RequirePlatformPermission>
                }
              />
              <Route
                path="/notifications"
                element={
                  <RequirePlatformPermission permission="notificationCentre">
                    <NotificationCentrePage />
                  </RequirePlatformPermission>
                }
              />
              <Route path="/activity" element={<ActivityTimelinePage />} />
              <Route
                path="/executive-dashboard"
                element={
                  <RequirePlatformPermission permission="executiveDashboard">
                    <ExecutiveDashboardPage />
                  </RequirePlatformPermission>
                }
              />
              <Route path="/customer-360" element={<Customer360Page />} />
              <Route
                path="/customer-360/:customerId"
                element={<Customer360Page />}
              />
              <Route path="/settings" element={<SettingsPage />} />
              <Route
                element={
                  <RequirePlatformPermission permission="supplierPayment">
                    <Outlet />
                  </RequirePlatformPermission>
                }
              >
                <Route
                  path="/supplier-payment"
                  element={<SupplierPaymentOverviewPage />}
                />
                <Route
                  path="/supplier-payment/suppliers"
                  element={<SupplierPaymentSuppliersPage />}
                />
                <Route
                  path="/supplier-payment/suppliers/:supplierId"
                  element={<SupplierPaymentSupplierDetailPage />}
                />
                <Route
                  path="/supplier-payment/invoices"
                  element={<SupplierPaymentInvoicesPage />}
                />
                <Route
                  path="/supplier-payment/invoices/:invoiceId"
                  element={<SupplierPaymentInvoiceDetailPage />}
                />
                <Route
                  path="/supplier-payment/payments"
                  element={<SupplierPaymentPaymentsPage />}
                />
                <Route
                  path="/supplier-payment/payments/:paymentId"
                  element={<SupplierPaymentPaymentDetailPage />}
                />
                <Route
                  path="/supplier-payment/documents"
                  element={<SupplierPaymentDocumentsPage />}
                />
              </Route>
              <Route path="*" element={<Navigate to="/returns" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </PlatformPermissionsProvider>
    </BrowserRouter>
  );
}

export default App;
