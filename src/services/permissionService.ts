import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

export const getSupplierLedgerPermissions = async () => {
  try {
    const ref = doc(db, "app_config", "permissions");
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      console.log("❌ NO DOCUMENT FOUND");
      return [];
    }

    const data = snap.data();

    console.log("🔥 FIRESTORE RAW:", data);

    return data?.supplierLedgerAllowedEmails || [];
  } catch (error) {
    console.error("❌ PERMISSION FETCH ERROR:", error);
    return [];
  }
};
