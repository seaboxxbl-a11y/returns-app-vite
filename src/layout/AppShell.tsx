/**
 * Platform application shell — persistent header + navigation.
 * Child routes render in the content outlet only (no full-page remount of chrome).
 */

import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../firebase/firebaseConfig";
import { logout } from "../firebase/auth";
import { usePlatformPermissions } from "../platform/PlatformPermissionsContext";
import {
  ACCESS_DENIED_MESSAGE,
  type AccessDeniedLocationState,
} from "../platform/RequirePlatformPermission";
import {
  ALLOWED_DASHBOARD_ROLES,
  isMerchandisingRole,
  normalizeRole,
  readStoredRole,
} from "../utils/userRole";
import { getSupplierLedgerPermissions } from "../services/permissionService";
import { isUserAllowedToSignIn } from "../utils/userFilters";
import { useTranslation } from "../i18n/LanguageProvider";

type DashTab = "returns" | "payments" | "customs" | "pickup dedouanement";

function tabFromPath(pathname: string): DashTab | null {
  if (pathname === "/" || pathname === "/returns") return "returns";
  if (pathname === "/payments") return "payments";
  if (pathname === "/customs") return "customs";
  if (pathname === "/pickup-dedouanement") return "pickup dedouanement";
  return null;
}

function navClass(active: boolean): string {
  return `sbx-nav-item${active ? " sbx-nav-item--active" : ""}`;
}

export default function AppShell() {
  const { t } = useTranslation();
  const location = useLocation();
  const { can, loading: permissionsLoading } = usePlatformPermissions();
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [role, setRole] = useState<string | null>(readStoredRole());
  const [displayName, setDisplayName] = useState<string>("");
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [canSeeSupplierLedger, setCanSeeSupplierLedger] = useState(false);
  const [accessDeniedBanner, setAccessDeniedBanner] = useState<string | null>(
    null
  );

  const isDriver = role === "driver";
  const isMerchandising = isMerchandisingRole(role ?? "");
  const canReturns = permissionsLoading || can("returns");
  const canPayments = permissionsLoading || can("payments");
  const canDeliveries = permissionsLoading || can("deliveries");
  const canDedouanement = permissionsLoading || can("dedouanement");
  const canCreditControl = permissionsLoading || can("creditControl");
  const canExecutiveDashboard = permissionsLoading || can("executiveDashboard");
  const canNotificationCentre = permissionsLoading || can("notificationCentre");
  const canAuditTrail = permissionsLoading || can("auditTrail");
  const canAnalyticsImport = permissionsLoading || can("analyticsImport");
  const canCreditImport = permissionsLoading || can("creditImport");
  const canSupplierPayment = permissionsLoading || can("supplierPayment");
  const opsTab = tabFromPath(location.pathname);

  useEffect(() => {
    const state = location.state as AccessDeniedLocationState | null;
    if (state?.accessDenied) {
      setAccessDeniedBanner(
        state.accessDeniedMessage || ACCESS_DENIED_MESSAGE
      );
    }
  }, [location.state]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser?.email) {
        setRole(null);
        setDisplayName("");
        setCanSeeSupplierLedger(false);
        return;
      }

      try {
        const allowedEmails = await getSupplierLedgerPermissions();
        const normalizedUser = currentUser.email.toLowerCase().trim();
        const normalizedList = (allowedEmails || []).map((e: string) =>
          e.toLowerCase().trim()
        );
        setCanSeeSupplierLedger(normalizedList.includes(normalizedUser));
      } catch {
        setCanSeeSupplierLedger(false);
      }

      try {
        const q = query(
          collection(db, "users"),
          where("email", "==", currentUser.email.toLowerCase())
        );
        const snap = await getDocs(q);
        if (snap.empty) return;
        const userDoc = snap.docs[0].data();
        if (!isUserAllowedToSignIn(userDoc)) return;
        const userRole = normalizeRole(userDoc.role);
        setRole(userRole);
        localStorage.setItem("seaboxxUserEmail", currentUser.email || "");
        localStorage.setItem("seaboxxUserRole", userRole);
        const name =
          typeof userDoc.name === "string" && userDoc.name.trim()
            ? userDoc.name.trim()
            : "";
        setDisplayName(name || currentUser.displayName || "");
      } catch {
        /* keep stored role */
      }
    });
    return () => unsub();
  }, []);

  const showDeliveryDashboard = useMemo(
    () =>
      !isMerchandising &&
      canDeliveries &&
      ALLOWED_DASHBOARD_ROLES.includes(normalizeRole(role)),
    [isMerchandising, canDeliveries, role]
  );

  return (
    <div className="sbx-ops sbx-fade-in">
      <div className="sbx-ops-inner">
        {!isOnline && (
          <div className="sbx-banner sbx-banner--warn" role="status">
            {t("app.offlineBanner")}
          </div>
        )}

        {accessDeniedBanner && (
          <div className="sbx-banner sbx-banner--warn" role="alert">
            {t("app.accessDenied")}
            <button
              type="button"
              className="ml-3 underline text-sm"
              onClick={() => setAccessDeniedBanner(null)}
            >
              {t("common.dismiss")}
            </button>
          </div>
        )}

        <header className="sbx-header sbx-card--static">
          <div className="sbx-nav w-full md:flex-1">
            {!isMerchandising && canReturns && (
              <NavLink
                to="/returns"
                className={() => navClass(opsTab === "returns")}
                end
              >
                {t("nav.returns")}
              </NavLink>
            )}

            {!isMerchandising && canPayments && (
              <NavLink
                to="/payments"
                className={() => navClass(opsTab === "payments")}
              >
                {t("nav.payments")}
              </NavLink>
            )}

            {canDeliveries && (
              <NavLink
                to="/deliveries-v3"
                className={({ isActive }) => navClass(isActive)}
              >
                {isMerchandising ? t("nav.supermarket") : t("nav.deliveries")}
              </NavLink>
            )}

            {canSeeSupplierLedger && (
              <NavLink
                to="/supplier-ledger"
                className={({ isActive }) =>
                  navClass(
                    isActive || location.pathname.startsWith("/supplier-ledger")
                  )
                }
              >
                {t("nav.supplierLedger")}
              </NavLink>
            )}

            {canSupplierPayment && (
              <NavLink
                to="/supplier-payment"
                className={() =>
                  navClass(location.pathname.startsWith("/supplier-payment"))
                }
              >
                {t("nav.supplierPayment")}
              </NavLink>
            )}

            {canCreditControl && (
              <NavLink
                to="/credit-control"
                className={() =>
                  navClass(location.pathname.startsWith("/credit-control"))
                }
              >
                {t("nav.creditControl")}
              </NavLink>
            )}

            {canCreditImport && (
              <NavLink
                to="/credit-control/import-centre"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.creditImport")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && canAnalyticsImport && (
              <NavLink
                to="/analytics/import-centre"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.importCentre")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && canExecutiveDashboard && (
              <NavLink
                to="/executive-dashboard"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.executive")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && canExecutiveDashboard && (
              <NavLink
                to="/analytics/executive"
                className={() =>
                  navClass(
                    location.pathname === "/analytics" ||
                      location.pathname.startsWith("/analytics/executive")
                  )
                }
              >
                {t("nav.analytics")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && (
              <NavLink
                to="/customer-360"
                className={() =>
                  navClass(location.pathname.startsWith("/customer-360"))
                }
              >
                {t("nav.customer360")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && canNotificationCentre && (
              <NavLink
                to="/notifications"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.notificationCentre")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && canAuditTrail && (
              <NavLink
                to="/audit"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.auditTrail")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && (
              <NavLink
                to="/activity"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("common.activity")}
              </NavLink>
            )}

            {showDeliveryDashboard && (
              <NavLink
                to="/dashboard"
                className={({ isActive }) => navClass(isActive)}
              >
                {t("nav.deliveryDashboard")}
              </NavLink>
            )}

            {!isDriver && !isMerchandising && (
              <NavLink
                to="/customs"
                className={() => navClass(opsTab === "customs")}
              >
                {t("nav.customs")}
              </NavLink>
            )}

            {!isMerchandising && canDedouanement && (
              <NavLink
                to="/pickup-dedouanement"
                className={() =>
                  navClass(opsTab === "pickup dedouanement")
                }
              >
                {t("nav.pickupDedouanement")}
              </NavLink>
            )}

            <NavLink
              to="/settings"
              className={({ isActive }) => navClass(isActive)}
            >
              {t("nav.settings")}
            </NavLink>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:items-center sm:justify-end w-full md:w-auto shrink-0">
            <div className="text-sm font-semibold text-slate-800 truncate max-w-[16rem]">
              {displayName || user?.email || ""}
            </div>

            <span
              className={`sbx-chip ${isOnline ? "sbx-chip--online" : "sbx-chip--offline"}`}
              role="status"
            >
              <span className="sbx-chip-dot" aria-hidden />
              {isOnline ? t("common.online") : t("common.offline")}
            </span>

            <button
              type="button"
              onClick={() => {
                window.location.href = `${window.location.origin}${location.pathname}${location.search}`;
              }}
              className="sbx-btn sbx-btn--primary"
            >
              {t("app.refreshApp")}
            </button>

            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("seaboxxUserEmail");
                localStorage.removeItem("seaboxxUserRole");
                logout();
              }}
              className="sbx-btn sbx-btn--danger"
            >
              {t("app.logout")}
            </button>
          </div>
        </header>

        <main className="sbx-shell-content mt-4 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
