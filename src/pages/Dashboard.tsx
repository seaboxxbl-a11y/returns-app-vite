import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { User } from "firebase/auth";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { signInWithGoogle, logout } from "../firebase/auth";
import { db, functions } from "../firebase/firebaseConfig";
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

export default function Dashboard() {
  const location = useLocation();
  const auth = getAuth();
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

  if (role === null) return <div className="p-10">Loading...</div>;

  if (isCimPortalRole(role ?? "")) {
    return (
      <div className="min-h-screen bg-slate-100 p-3 md:p-6">
        <div className="w-full max-w-screen-lg mx-auto px-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6 bg-white p-4 md:p-6 rounded-2xl shadow">
            <div>
              <h1 className="text-xl md:text-2xl font-semibold text-gray-900">
                CIM portal
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Completed deliveries sent to CIM
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("seaboxxUserEmail");
                localStorage.removeItem("seaboxxUserRole");
                logout();
              }}
              className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm md:text-base w-full sm:w-auto"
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
    <div className="min-h-screen bg-slate-100 p-3 md:p-6">
      <div className="w-full max-w-screen-lg mx-auto px-4">
        {!isOnline && (
          <div
            className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 text-center"
            role="status"
          >
            Offline mode – data will sync automatically
          </div>
        )}

        {/* HEADER */}
        <div className="flex flex-col gap-4 md:flex-row md:justify-between md:items-center mb-6 md:mb-8 bg-white p-3 md:p-6 rounded-2xl shadow">

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap w-full md:flex-1 min-w-0">

            {!isMerchandising && (
              <>
                <button
                  onClick={() => setActiveTab("returns")}
                  className={`px-3 py-2 md:px-4 md:py-2 rounded-lg text-sm md:text-base ${
                    activeTab === "returns"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200"
                  }`}
                >
                  Returns
                </button>

                <button
                  onClick={() => setActiveTab("payments")}
                  className={`px-3 py-2 md:px-4 md:py-2 rounded-lg text-sm md:text-base ${
                    activeTab === "payments"
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200"
                  }`}
                >
                  Payments
                </button>
              </>
            )}
            <Link
              to="/deliveries-v3"
              className={`inline-flex items-center justify-center px-3 py-2 md:px-4 md:py-2 rounded-lg text-sm md:text-base ${
                location.pathname === "/deliveries-v3"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-200"
              }`}
            >
              {isMerchandising ? "Supermarket" : "Deliveries"}
            </Link>

            {/* Delivery analytics: allowed roles only — never show to drivers */}
            {!isMerchandising &&
              ALLOWED_DASHBOARD_ROLES.includes(normalizeRole(role)) && (
              <Link
                to="/dashboard"
                className="inline-flex items-center px-3 py-2 md:px-4 md:py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-800 text-sm md:text-base font-medium"
              >
                Delivery dashboard
              </Link>
            )}

            {!isDriver && !isMerchandising && (
              <button
                onClick={() => setActiveTab("customs")}
                className={`px-3 py-2 md:px-4 md:py-2 rounded-lg text-sm md:text-base ${
                  activeTab === "customs"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200"
                }`}
              >
                Customs
              </button>
            )}

            {!isMerchandising && (
              <button
                onClick={() => setActiveTab("pickup dedouanement")}
                className={`px-3 py-2 md:px-4 md:py-2 rounded-lg text-sm md:text-base ${
                  activeTab === "pickup dedouanement"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200"
                }`}
              >
                pickup dedouanement
              </button>
            )}

          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-center sm:justify-end w-full md:w-auto shrink-0">
            <div className="text-sm md:text-base lg:text-lg font-semibold">
              Welcome {usersList.find(u => u.email === user.email)?.name || user.email}
            </div>

            <div className="text-sm md:text-base">
              {isOnline
                ? <span className="text-green-600">🟢 Online</span>
                : <span className="text-red-600">🔴 Offline</span>}
            </div>

            <button
              type="button"
              onClick={() => {
                window.location.href =
                  `${window.location.origin}?refresh=${new Date().getTime()}`;
              }}
              className="px-3 py-1 rounded bg-blue-600 text-white"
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
              className="bg-red-500 text-white px-4 py-2 rounded-lg w-full sm:w-auto text-sm md:text-base"
            >
              Logout
            </button>
          </div>

        </div>

        {/* TABS */}
        {isMerchandising && (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center text-gray-700 shadow">
            <p className="mb-4 text-base">
              Supermarket deliveries use the dedicated Deliveries V3 page.
            </p>
            <Link
              to="/deliveries-v3"
              className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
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
