import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import {
  ALLOWED_DASHBOARD_ROLES,
  normalizeRole,
} from "../utils/userRole";
import { isUserAllowedToSignIn } from "../utils/userFilters";
import DeliveryDashboard from "./DeliveryDashboard";

/**
 * /dashboard is only mounted when the user's role is in ALLOWED_DASHBOARD_ROLES.
 * Drivers and unknown roles are redirected home (same rule as DeliveryDashboard).
 */
export default function DeliveryDashboardGate() {
  const auth = getAuth();
  const [roleResolved, setRoleResolved] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setRoleResolved(false);
      if (!user) {
        setRole(null);
        setRoleResolved(true);
        return;
      }
      try {
        const q = query(
          collection(db, "users"),
          where("email", "==", user.email?.toLowerCase() ?? "")
        );
        const snap = await getDocs(q);
        if (snap.empty) {
          setRole(null);
        } else {
          const userDoc = snap.docs[0].data();
          if (!isUserAllowedToSignIn(userDoc)) {
            setRole(null);
          } else {
            const r = normalizeRole(userDoc.role);
            localStorage.setItem("seaboxxUserRole", r);
            setRole(r);
          }
        }
      } catch {
        setRole(null);
      }
      setRoleResolved(true);
    });
    return () => unsub();
  }, [auth]);

  if (!roleResolved) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <p className="text-gray-600">Loading…</p>
      </div>
    );
  }

  if (!ALLOWED_DASHBOARD_ROLES.includes(normalizeRole(role))) {
    return <Navigate to="/returns" replace />;
  }

  return <DeliveryDashboard />;
}
