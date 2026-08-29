import { initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectStorageEmulator, getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";
import {
  FIREBASE_EMULATOR_HOSTS,
  isFirebaseEmulatorMode,
} from "./emulatorMode";

const firebaseConfig = {
  apiKey: "AIzaSyAaqwrwfOUFROoKeIiUJBEDadoHuzNUIgY",
  authDomain: "seaboxx-returns.firebaseapp.com",
  projectId: "seaboxx-returns",
  storageBucket: "seaboxx-returns.firebasestorage.app",
  messagingSenderId: "323890040360",
  appId: "1:323890040360:web:c74b114ee74a1446f82f1d",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
/** Matches Cloud Functions region for `migrateCompletedDeliveryPdfs` (v2). */
export const functions = getFunctions(app, "us-central1");

const EMULATOR_CONNECTED_KEY = "__SEABOXX_FIREBASE_EMULATORS_CONNECTED__";

function connectFirebaseEmulatorsOnce(): void {
  const globalState = globalThis as typeof globalThis & {
    [EMULATOR_CONNECTED_KEY]?: boolean;
  };

  if (globalState[EMULATOR_CONNECTED_KEY]) {
    return;
  }

  const { firestore, auth: authHost, storage: storageHost } =
    FIREBASE_EMULATOR_HOSTS;

  connectFirestoreEmulator(db, firestore.host, firestore.port);
  connectAuthEmulator(auth, authHost, { disableWarnings: true });
  connectStorageEmulator(storage, storageHost.host, storageHost.port);

  globalState[EMULATOR_CONNECTED_KEY] = true;

  console.info(
    "%cFirebase Emulator Mode ENABLED — using local Firestore/Auth/Storage at 127.0.0.1",
    "color:#0e7490;font-weight:bold;"
  );
  console.info(
    `Firestore: ${firestore.host}:${firestore.port} | Auth: ${authHost} | Storage: ${storageHost.host}:${storageHost.port}`
  );
}

if (isFirebaseEmulatorMode) {
  connectFirebaseEmulatorsOnce();
}

export default app;
