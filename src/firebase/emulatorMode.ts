/**
 * True when Vite dev server should use Firebase Emulator Suite (opt-in).
 * Production builds never set VITE_USE_FIREBASE_EMULATORS.
 */
export const isFirebaseEmulatorMode =
  import.meta.env.DEV === true &&
  import.meta.env.VITE_USE_FIREBASE_EMULATORS === "true";

export const FIREBASE_EMULATOR_HOSTS = {
  firestore: { host: "127.0.0.1", port: 8080 },
  auth: "http://127.0.0.1:9099",
  storage: { host: "127.0.0.1", port: 9199 },
} as const;
