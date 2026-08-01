import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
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
import DriversTab from "../components/DriversTab";
import CimDeliveriesPortal from "../components/CimDeliveriesPortal";
import {
  ALLOWED_DASHBOARD_ROLES,
  canManageReturns,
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
import { getSupplierLedgerPermissions } from "../services/permissionService";
import RouteFallback from "../ui/components/RouteFallback";

export default function Dashboard() {
  const location = useLocation();
  // ✅ ADD pickup dedouanement to tab type (SAFE)
  const [activeTab, setActiveTab] = useState<
    "returns" | "payments" | "customs" | "pickup dedouanement"
  >("returns");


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
  const [canSeeSupplierLedger, setCanSeeSupplierLedger] = useState<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user?.email) {
        setCanSeeSupplierLedger(false);
        return;
      }

      const allowedEmails = await getSupplierLedgerPermissions();
      const normalizedUser = user.email.toLowerCase().trim();
      const normalizedList = (allowedEmails || []).map((e: string) =>
        e.toLowerCase().trim()
      );
      const hasAccess = normalizedList.includes(normalizedUser);

      console.log("TAB CHECK:", {
        user: normalizedUser,
        allowed: normalizedList,
        result: hasAccess,
      });

      setCanSeeSupplierLedger(hasAccess);
    });

    return () => unsub();
  }, []);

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

  // ✅ DRIVER CHECK
 
  useEffect(() => {
    if (isDriver && activeTab === "customs") {
      setActiveTab("pickup dedouanement"); // 🔥 improved
    }
  }, [isDriver]);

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
            Seaboxx Operations
          </h1>

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg"
          >
            Login with Google
          </button>
        </div>
      </div>
    );
  }

  if (role === null) {
    return <RouteFallback label="Loading workspace…" />;
  }

  if (isCimPortalRole(role ?? "")) {
    return (
      <div className="sbx-ops">
        <div className="sbx-ops-inner">
          <div className="sbx-header sbx-card--static">
            <div>
              <p className="sbx-eyebrow">Seaboxx</p>
              <h1 className="sbx-title">CIM portal</h1>
              <p className="sbx-subtitle">Completed deliveries sent to CIM</p>
            </div>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("seaboxxUserEmail");
                localStorage.removeItem("seaboxxUserRole");
                logout();
              }}
              className="sbx-btn sbx-btn--danger"
            >
              Logout
            </button>
          </div>
          <CimDeliveriesPortal user={user} />
        </div>
      </div>
    );
  }

  /* MAIN UI */
  return (
    <div className="sbx-ops sbx-fade-in">
      <div className="sbx-ops-inner">
        {!isOnline && (
          <div className="sbx-banner sbx-banner--warn" role="status">
            Offline mode – data will sync automatically
          </div>
        )}

        {/* HEADER */}
        <header className="sbx-header sbx-card--static">
          <div className="sbx-nav w-full md:flex-1">
            {!isMerchandising && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab("returns")}
                  className={`sbx-nav-item ${
                    activeTab === "returns" ? "sbx-nav-item--active" : ""
                  }`}
                >
                  Returns
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("payments")}
                  className={`sbx-nav-item ${
                    activeTab === "payments" ? "sbx-nav-item--active" : ""
                  }`}
                >
                  Payments
                </button>
              </>
            )}
            <Link
              to="/deliveries-v3"
              className={`sbx-nav-item ${
                location.pathname === "/deliveries-v3" ? "sbx-nav-item--active" : ""
              }`}
            >
              {isMerchandising ? "Supermarket" : "Deliveries"}
            </Link>

            {canSeeSupplierLedger && (
              <Link
                to="/supplier-ledger"
                className={`sbx-nav-item ${
                  location.pathname === "/supplier-ledger"
                    ? "sbx-nav-item--active"
                    : ""
                }`}
              >
                Supplier Ledger
              </Link>
            )}

            <Link
              to="/credit-control"
              className={`sbx-nav-item ${
                location.pathname.startsWith("/credit-control")
                  ? "sbx-nav-item--active"
                  : ""
              }`}
            >
              Credit Control
            </Link>

            {!isDriver && !isMerchandising && (
              <Link
                to="/executive-dashboard"
                className={`sbx-nav-item ${
                  location.pathname === "/executive-dashboard"
                    ? "sbx-nav-item--active"
                    : ""
                }`}
              >
                Executive
              </Link>
            )}

            {!isDriver && !isMerchandising && (
              <>
                <Link to="/notifications" className="sbx-nav-item">
                  Notifications
                </Link>
                <Link to="/activity" className="sbx-nav-item">
                  Activity
                </Link>
              </>
            )}

            {/* Delivery analytics: allowed roles only — never show to drivers */}
            {!isMerchandising &&
              ALLOWED_DASHBOARD_ROLES.includes(normalizeRole(role)) && (
                <Link to="/dashboard" className="sbx-nav-item">
                  Delivery dashboard
                </Link>
              )}

            {!isDriver && !isMerchandising && (
              <button
                type="button"
                onClick={() => setActiveTab("customs")}
                className={`sbx-nav-item ${
                  activeTab === "customs" ? "sbx-nav-item--active" : ""
                }`}
              >
                Customs
              </button>
            )}

            {!isMerchandising && (
              <button
                type="button"
                onClick={() => setActiveTab("pickup dedouanement")}
                className={`sbx-nav-item ${
                  activeTab === "pickup dedouanement" ? "sbx-nav-item--active" : ""
                }`}
              >
                Pickup / Dedouanement
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:items-center sm:justify-end w-full md:w-auto shrink-0">
            <div className="text-sm font-semibold text-slate-800 truncate max-w-[16rem]">
              {usersList.find((u) => u.email === user.email)?.name || user.email}
            </div>

            <span
              className={`sbx-chip ${isOnline ? "sbx-chip--online" : "sbx-chip--offline"}`}
              role="status"
            >
              <span className="sbx-chip-dot" aria-hidden />
              {isOnline ? "Online" : "Offline"}
            </span>

            <button
              type="button"
              onClick={() => {
                window.location.href = `${window.location.origin}?refresh=${new Date().getTime()}`;
              }}
              className="sbx-btn sbx-btn--primary"
            >
              Refresh App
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
              Logout
            </button>
          </div>
        </header>

        {/* TABS */}
        {isMerchandising && (
          <div className="sbx-card text-center">
            <p className="mb-4 text-sm text-slate-600">
              Supermarket deliveries use the dedicated Deliveries V3 page.
            </p>
            <Link to="/deliveries-v3" className="sbx-btn sbx-btn--primary">
              Open Supermarket
            </Link>
          </div>
        )}

        {!isMerchandising && activeTab === "returns" && (
          <ReturnsTab
            user={user}
            role={role}
            returnsList={returnsList}
            usersList={usersList}
            driverSelectUsers={driverSelectUsers}
          />
        )}

        {!isMerchandising && activeTab === "payments" && (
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
          <CustomsTab />
        )}

        {!isMerchandising && activeTab === "pickup dedouanement" && (
          <DriversTab isDriver={isDriver} />
        )}
      </div>
    </div>
  );
}
