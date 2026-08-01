import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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

import RouteFallback from "./ui/components/RouteFallback";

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

function CcLazyFallback() {
  return <RouteFallback />;
}

function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        startNotificationSubscriber();
        startActivityTimelineSubscriber();
      }
    });

    return () => unsubscribe();
  }, []);

  if (loading) return <RouteFallback label="Starting Seaboxx…" />;

  if (!user) return <Login />;

  return (
    <BrowserRouter>
      <RouteProgressBar />
      <GlobalSearchHost />
      <Suspense fallback={<CcLazyFallback />}>
        <Routes>
          <Route path="/dashboard" element={<DeliveryDashboardGate />} />
          <Route path="/deliveries-v2" element={<DeliveriesV2 />} />
          <Route path="/deliveries-v3" element={<DeliveriesV3 />} />
          <Route path="/supplier-ledger" element={<SupplierLedgerPage />} />
          <Route
            path="/supplier-ledger/:supplierId"
            element={<SupplierDetailPage />}
          />
          <Route path="/credit-control" element={<CreditControlPage />} />
          <Route
            path="/credit-control/workbench"
            element={<AccountantWorkbenchPage />}
          />
          <Route path="/credit-control/reports" element={<ReportsPage />} />
          <Route path="/credit-control/customers" element={<CustomersPage />} />
          <Route
            path="/credit-control/customers/:customerId"
            element={<CustomerProfilePage />}
          />
          <Route
            path="/credit-control/import-centre"
            element={<ImportCentrePage />}
          />
          <Route
            path="/analytics"
            element={<AnalyticsExecutiveDashboardPage />}
          />
          <Route
            path="/analytics/executive"
            element={<AnalyticsExecutiveDashboardPage />}
          />
          <Route
            path="/analytics/import-centre"
            element={<AnalyticsImportCentrePage />}
          />
          <Route
            path="/analytics/comparison-studio"
            element={<AnalyticsComparisonStudioPage />}
          />
          <Route
            path="/analytics/reports"
            element={<AnalyticsReportBuilderPage />}
          />
          <Route
            path="/analytics/insights"
            element={<AnalyticsInsightsPage />}
          />
          <Route path="/search" element={<SearchCentrePage />} />
          <Route path="/audit" element={<AuditTrailPage />} />
          <Route
            path="/notifications"
            element={<NotificationCentrePage />}
          />
          <Route path="/activity" element={<ActivityTimelinePage />} />
          <Route
            path="/executive-dashboard"
            element={<ExecutiveDashboardPage />}
          />
          <Route path="/customer-360" element={<Customer360Page />} />
          <Route
            path="/customer-360/:customerId"
            element={<Customer360Page />}
          />
          <Route path="/*" element={<Dashboard />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
