/**
 * Loads the signed-in user's Firestore `platformPermissions` for UI gating.
 * Does not change auth, roles, or business logic.
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../firebase/firebaseConfig";
import {
  hasPlatformPermission,
  resolvePlatformPermission,
  type PlatformPermissionName,
  type PlatformPermissions,
  type UserLikeWithPlatformPermissions,
} from "../utils/platformPermissions";

type PlatformPermissionsContextValue = {
  /** Firestore user doc fields used for permission checks (may be null while loading / signed out). */
  userDoc: UserLikeWithPlatformPermissions;
  loading: boolean;
  can: (permission: PlatformPermissionName | string) => boolean;
  platformPermissions: PlatformPermissions | null;
};

const PlatformPermissionsContext =
  createContext<PlatformPermissionsContextValue | null>(null);

export function PlatformPermissionsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [userDoc, setUserDoc] = useState<UserLikeWithPlatformPermissions>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser?.email) {
        setUserDoc(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const uidSnap = await getDoc(doc(db, "users", fbUser.uid));
        if (uidSnap.exists()) {
          setUserDoc(uidSnap.data() as UserLikeWithPlatformPermissions);
        } else {
          const q = query(
            collection(db, "users"),
            where("email", "==", fbUser.email.toLowerCase())
          );
          const snap = await getDocs(q);
          if (snap.empty) {
            setUserDoc({});
          } else {
            setUserDoc(snap.docs[0].data() as UserLikeWithPlatformPermissions);
          }
        }
      } catch (err) {
        console.error("Failed to load platformPermissions:", err);
        setUserDoc({});
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const value = useMemo<PlatformPermissionsContextValue>(() => {
    const platformPermissions =
      userDoc?.platformPermissions &&
      typeof userDoc.platformPermissions === "object"
        ? userDoc.platformPermissions
        : null;

    return {
      userDoc,
      loading,
      platformPermissions,
      can: (permission) =>
        permission === "analyticsImport"
          ? resolvePlatformPermission(userDoc, permission)
          : hasPlatformPermission(userDoc, permission),
    };
  }, [userDoc, loading]);

  return (
    <PlatformPermissionsContext.Provider value={value}>
      {children}
    </PlatformPermissionsContext.Provider>
  );
}

export function usePlatformPermissions(): PlatformPermissionsContextValue {
  const ctx = useContext(PlatformPermissionsContext);
  if (!ctx) {
    throw new Error(
      "usePlatformPermissions must be used within PlatformPermissionsProvider"
    );
  }
  return ctx;
}
