import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { signInWithGoogle, logout } from "../firebase/auth";
import { auth, db, functions } from "../firebase/firebaseConfig";
import { httpsCallable } from "firebase/functions";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  where,
  getDocs
} from "firebase/firestore";

import ReturnsTab from "../components/ReturnsTab";
import PaymentsTab from "../components/PaymentsTab";
import CustomsTab from "../components/CustomsTab";
import CustomsWorkspaceShell from "../components/CustomsWorkspaceShell";
import DriversTab from "../components/DriversTab";
import CimDeliveriesPortal from "../components/CimDeliveriesPortal";
import {
  isCimPortalRole,
  isMerchandisingRole,
  normalizeRole,
  readStoredRole,
} from "../utils/userRole";
import {
  filterUsersForDriverSelect,
  isUserAllowedToSignIn,
} from "../utils/userFilters";
import {
  offlineQueuesPendingCount,
  syncAllOfflineQueuesToFirestore,
} from "../utils/offlineQueueSync";
import RouteFallback from "../ui/components/RouteFallback";
import { usePlatformPermissions } from "../platform/PlatformPermissionsContext";
import { useTranslation } from "../i18n/LanguageProvider";

type DashTab = "returns" | "payments" | "customs" | "pickup dedouanement";

function tabFromPath(pathname: string): DashTab {
  if (pathname === "/payments") return "payments";
  if (pathname === "/customs") return "customs";
  if (pathname === "/pickup-dedouanement") return "pickup dedouanement";
  return "returns";
}

function scrollDashboardToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  document.scrollingElement?.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

/** After tab content paints, align the module heading with the top of the viewport. */
function scrollModuleHeadingIntoView(): void {
  const heading = document.querySelector(".sbx-shell-content h2");
  if (!heading) return;
  heading.scrollIntoView({ block: "start", behavior: "instant" });
}

export default function Dashboard() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, loading: permissionsLoading } = usePlatformPermissions();
  const activeTab = tabFromPath(location.pathname);

  useLayoutEffect(() => {
    scrollDashboardToTop();
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname === "/customs") return;
    scrollModuleHeadingIntoView();
  }, [location.pathname]);

  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const isDriver = role === "driver";
  const isMerchandising = isMerchandisingRole(role ?? "");
  const [returnsList, setReturnsList] = useState<any[]>([]);
  const [paymentsList, setPaymentsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [offlinePendingCount, setOfflinePendingCount] = useState(0);
  const [migrationRunning, setMigrationRunning] = useState(false);

  const canDeliveries = permissionsLoading || can("deliveries");

  // Strict checks (after load) for tab content protection
  const allowReturns = can("returns");
  const allowPayments = can("payments");
  const allowDedouanement = can("dedouanement");

  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await syncAllOfflineQueuesToFirestore();
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing]);

  const runCompletedPdfsMigration = useCallback(async () => {
    setMigrationRunning(true);
    try {
      const migrate = httpsCallable(functions, "migrateCompletedDeliveryPdfs");
      const result = await migrate({
        confirmKey: "CONFIRM_MIGRATE_COMPLETED_DELIVERY_PDFS",
      });
      console.log("migrateCompletedDeliveryPdfs result:", result.data);
      alert(
        `Migration finished. Check console for full result.\n\n${JSON.stringify(result.data, null, 2).slice(0, 800)}`
      );
    } catch (err) {
      console.error("migrateCompletedDeliveryPdfs failed:", err);
      alert(`Migration failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setMigrationRunning(false);
    }
  }, []);

  useEffect(() => {
    const bump = () => setOfflinePendingCount(offlineQueuesPendingCount());
    bump();
    window.addEventListener("seaboxx-offline-queues-updated", bump);
    return () =>
      window.removeEventListener("seaboxx-offline-queues-updated", bump);
  }, []);

  useEffect(() => {
    setOfflinePendingCount(offlineQueuesPendingCount());
  }, [activeTab, user]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void handleSync();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [handleSync]);

  const driverSelectUsers = useMemo(
    () => filterUsersForDriverSelect(usersList),
    [usersList]
  );

  // ✅ DRIVER CHECK — redirect away from customs via URL
  useEffect(() => {
    if (isDriver && activeTab === "customs") {
      navigate(
        allowDedouanement || permissionsLoading
          ? "/pickup-dedouanement"
          : allowReturns
            ? "/returns"
            : allowPayments
              ? "/payments"
              : "/returns",
        { replace: true }
      );
    }
  }, [
    isDriver,
    activeTab,
    allowDedouanement,
    allowReturns,
    allowPayments,
    permissionsLoading,
    navigate,
  ]);

  // Switch away from modules the user cannot access via platformPermissions
  useEffect(() => {
    if (permissionsLoading || isMerchandising) return;

    const tabOk = (tab: DashTab): boolean => {
      if (tab === "returns") return allowReturns;
      if (tab === "payments") return allowPayments;
      if (tab === "pickup dedouanement") return allowDedouanement;
      if (tab === "customs") return !isDriver;
      return false;
    };

    if (tabOk(activeTab)) return;

    const fallback: Array<{ tab: DashTab; path: string }> = [
      { tab: "returns", path: "/returns" },
      { tab: "payments", path: "/payments" },
      { tab: "pickup dedouanement", path: "/pickup-dedouanement" },
      { tab: "customs", path: "/customs" },
    ];
    const next = fallback.find((f) => tabOk(f.tab));
    if (next) navigate(next.path, { replace: true });
  }, [
    permissionsLoading,
    isMerchandising,
    isDriver,
    activeTab,
    allowReturns,
    allowPayments,
    allowDedouanement,
    navigate,
  ]);

  /* OFFLINE AUTO LOGIN */
  useEffect(() => {
    const savedEmail = localStorage.getItem("seaboxxUserEmail");
    const storedRole = readStoredRole();

    if (savedEmail && localStorage.getItem("seaboxxUserRole") != null && !user) {
      setUser({ email: savedEmail } as User);
      setRole(storedRole);
    }
  }, []);

  /* AUTH */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      console.log("USER UID:", currentUser?.uid);

      if (currentUser) {
        const q = query(
          collection(db, "users"),
          where("email", "==", currentUser.email?.toLowerCase())
        );

        const snap = await getDocs(q);

        if (snap.empty) {
          if (!navigator.onLine) return;
          alert("Access denied.");
          logout();
          return;
        }

        const userDoc = snap.docs[0].data();
        if (!isUserAllowedToSignIn(userDoc)) {
          if (!navigator.onLine) return;
          alert("Access denied. This account is deactivated.");
          logout();
          return;
        }

        const userRole = normalizeRole(userDoc.role);
        setRole(userRole);

        localStorage.setItem("seaboxxUserEmail", currentUser.email || "");
        localStorage.setItem("seaboxxUserRole", userRole);

      } else {
        setRole(null);
      }
    });

    return () => unsub();
  }, []);

  /* RETURNS */
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "returns"),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, snapshot => {
      const data: any[] = [];
      snapshot.forEach(doc =>
        data.push({ id: doc.id, ...doc.data() })
      );
      setReturnsList(data);
    });

    return () => unsub();
  }, [user]);

  /* PAYMENTS */
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, "payments"),
      orderBy("createdAt", "desc")
    );

    const unsub = onSnapshot(q, snapshot => {
      const data: any[] = [];
      snapshot.forEach(doc =>
        data.push({ id: doc.id, ...doc.data() })
      );
      setPaymentsList(data);
    });

    return () => unsub();
  }, [user]);

  /* USERS */
  useEffect(() => {
    if (!user) return;

    const load = async () => {
      const snap = await getDocs(collection(db, "users"));
      const list: any[] = [];

      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          email: d.email,
          name: d.name,
          role: d.role,
          active: d.active,
          isActive: d.isActive,
        });
      });

      setUsersList(list);
    };

    load();
  }, [user]);

  /* INTERNET STATUS */
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  /* LOGIN SCREEN */
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="bg-white p-10 rounded-2xl shadow-xl text-center">
          <h1 className="text-2xl font-bold mb-4">
            {t("dashboard.operations")}
          </h1>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg"
          >
            {t("dashboard.loginGoogle")}
          </button>
        </div>
      </div>
    );
  }

  if (role === null) {
    return <RouteFallback label={t("app.loadingWorkspace")} />;
  }

  if (isCimPortalRole(role ?? "")) {
    return (
      <div>
        <div className="mb-4">
          <p className="sbx-eyebrow">Seaboxx</p>
          <h1 className="sbx-title">{t("dashboard.cimPortal")}</h1>
          <p className="sbx-subtitle">{t("dashboard.cimSubtitle")}</p>
        </div>
        <CimDeliveriesPortal user={user} />
      </div>
    );
  }

  /* CONTENT ONLY — chrome lives in AppShell */
  return (
    <div>
        {isMerchandising && canDeliveries && (
          <div className="sbx-card text-center">
            <p className="mb-4 text-sm text-slate-600">
              {t("dashboard.supermarketHint")}
            </p>
            <Link to="/deliveries-v3" className="sbx-btn sbx-btn--primary">
              {t("dashboard.openSupermarket")}
            </Link>
          </div>
        )}

        {!isMerchandising && activeTab === "returns" && allowReturns && (
          <ReturnsTab
            user={user}
            role={role}
            returnsList={returnsList}
            usersList={usersList}
            driverSelectUsers={driverSelectUsers}
          />
        )}

        {!isMerchandising && activeTab === "payments" && allowPayments && (
          <PaymentsTab
            user={user}
            role={role}
            paymentsList={paymentsList}
            usersList={usersList}
            driverSelectUsers={driverSelectUsers}
          />
        )}

        {/* KEEP ORIGINAL LOGIC */}
        {!isMerchandising && activeTab === "customs" && !isDriver && (
          <CustomsWorkspaceShell>
            <CustomsTab />
          </CustomsWorkspaceShell>
        )}

        {!isMerchandising &&
          activeTab === "pickup dedouanement" &&
          allowDedouanement && <DriversTab isDriver={isDriver} />}

        {!isMerchandising &&
          !permissionsLoading &&
          ((activeTab === "returns" && !allowReturns) ||
            (activeTab === "payments" && !allowPayments) ||
            (activeTab === "pickup dedouanement" && !allowDedouanement)) && (
            <div className="sbx-card" role="alert">
              <p className="text-sm font-semibold text-slate-800">
                {t("app.accessDenied")}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {t("app.noPermissionSection")}
              </p>
            </div>
          )}
    </div>
  );
}
