import {
  setPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { auth } from "./firebaseConfig";
import { ensureSeaboxxGoogleUser } from "./provisionGoogleUser";

export async function signInWithGoogle(): Promise<void> {
  await setPersistence(auth, browserLocalPersistence);

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account",
  });

  const { user } = await signInWithPopup(auth, provider);
  await ensureSeaboxxGoogleUser(user);
}

export const logout = () => signOut(auth);

export { auth };
