/**
 * Post-login home route: send users to the first module they can access.
 * Emulator test users with supplierPayment (but not returns) land on Supplier Payment.
 */

import { Navigate } from "react-router-dom";
import { isFirebaseEmulatorMode } from "../firebase/emulatorMode";
import { useTranslation } from "../i18n/LanguageProvider";
import RouteFallback from "../ui/components/RouteFallback";
import { usePlatformPermissions } from "./PlatformPermissionsContext";

export default function HomeRedirect() {
  const { t } = useTranslation();
  const { can, loading } = usePlatformPermissions();

  if (loading) {
    return <RouteFallback label={t("app.checkingAccess")} />;
  }

  if (can("returns")) {
    return <Navigate to="/returns" replace />;
  }

  if (can("supplierPayment")) {
    return <Navigate to="/supplier-payment" replace />;
  }

  if (can("creditControl")) {
    return <Navigate to="/credit-control" replace />;
  }

  if (can("executiveDashboard")) {
    return <Navigate to="/executive-dashboard" replace />;
  }

  if (can("deliveries")) {
    return <Navigate to="/deliveries-v3" replace />;
  }

  if (isFirebaseEmulatorMode) {
    return <Navigate to="/settings" replace />;
  }

  return <Navigate to="/returns" replace />;
}
