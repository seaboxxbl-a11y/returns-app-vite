import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";

const firebaseConfig = {
  apiKey: "AIzaSyAaqwrwfOUFROoKeIiUJBEDadoHuzNUIgY",
  authDomain: "seaboxx-returns.firebaseapp.com",
  projectId: "seaboxx-returns",
  storageBucket: "seaboxx-returns.firebasestorage.app",
  messagingSenderId: "323890040360",
  appId: "1:323890040360:web:c74b114ee74a1446f82f1d"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
/** Matches Cloud Functions region for `migrateCompletedDeliveryPdfs` (v2). */
export const functions = getFunctions(app, "us-central1");

export default app;