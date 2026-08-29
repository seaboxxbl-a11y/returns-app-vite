import { auth } from "../../firebase/firebaseConfig";

export function supplierPaymentActorLabel(): string {
  const user = auth.currentUser;
  if (!user) return "system";
  return (user.email || user.displayName || user.uid || "unknown").trim() || "unknown";
}
