/**
 * EMULATOR ONLY — verify Supplier Payment access control (app permission + Firestore rules).
 * Does not modify data. Does not target production.
 *
 * Usage:
 *   npm run verify:emulator:supplier-payment-access
 */

const fs = require("fs");
const path = require("path");
const {
  AUTHORIZED_SUPPLIER_PAYMENT_EMAILS,
  EMULATOR_TEST_EMAIL,
  EMULATOR_DENIED_TEST_EMAIL,
  EMULATOR_DENIED_TEST_PASSWORD,
  assertEmulatorOnly,
} = require("./lib/supplierPaymentAccess.cjs");

const ROOT = path.resolve(__dirname, "..");
const REPORT_PATH = path.join(ROOT, "supplier-payment-access-verification-report.json");
const PROJECT_ID = "seaboxx-returns";
const EMULATOR_AUTH_PASSWORD = "Seaboxx-Emulator-SP-2026!";
const TEST_PASSWORD = "Seaboxx-Emulator-Test-2026!";

async function tryReadSpSuppliers(auth, db, email, password) {
  const { signInWithEmailAndPassword, signOut } = await import("firebase/auth");
  const { collection, getDocs } = await import("firebase/firestore");

  await signOut(auth).catch(() => {});
  await signInWithEmailAndPassword(auth, email, password);
  try {
    const snap = await getDocs(collection(db, "sp_suppliers"));
    return { ok: true, count: snap.size, error: null, code: null };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err ? String(err.code) : "unknown";
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : String(err),
      code,
    };
  } finally {
    await signOut(auth).catch(() => {});
  }
}

async function loadUserPermission(dbAdmin, email) {
  const normalized = email.toLowerCase().trim();
  const snap = await dbAdmin.collection("users").get();
  for (const doc of snap.docs) {
    const data = doc.data() || {};
    if (String(data.email || "").toLowerCase().trim() === normalized) {
      return data.platformPermissions?.supplierPayment === true;
    }
  }
  return null;
}

async function main() {
  assertEmulatorOnly();

  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  process.env.GCLOUD_PROJECT ??= PROJECT_ID;

  const { initializeApp } = await import("firebase/app");
  const { getAuth, connectAuthEmulator } = await import("firebase/auth");
  const { getFirestore, connectFirestoreEmulator } = await import("firebase/firestore");
  const { initializeApp: initAdmin, getApps } = await import("firebase-admin/app");
  const { getFirestore: getAdminDb } = await import("firebase-admin/firestore");

  if (!getApps().length) {
    initAdmin({ projectId: PROJECT_ID });
  }
  const dbAdmin = getAdminDb();

  const clientApp = initializeApp(
    {
      apiKey: "fake-api-key",
      authDomain: "localhost",
      projectId: PROJECT_ID,
    },
    "sp-access-verify"
  );
  const auth = getAuth(clientApp);
  const db = getFirestore(clientApp);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);

  const migratedCounts = {
    suppliers: (await dbAdmin.collection("sp_suppliers").get()).size,
    invoices: (await dbAdmin.collection("sp_invoices").get()).size,
    payments: (await dbAdmin.collection("sp_payments").get()).size,
    adjustments: (await dbAdmin.collection("sp_adjustments").get()).size,
    allocations: (await dbAdmin.collection("sp_allocations").get()).size,
  };

  const report = {
    generatedAt: new Date().toISOString(),
    target: {
      project: PROJECT_ID,
      firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST,
      production: false,
    },
    migratedDataCounts: migratedCounts,
    migratedDataIntact:
      migratedCounts.suppliers === 60 &&
      migratedCounts.invoices === 355 &&
      migratedCounts.payments === 333 &&
      migratedCounts.adjustments === 8 &&
      migratedCounts.allocations === 325,
    authorisedTests: [],
    unauthorisedTests: [],
    permissionArchitecture: {
      frontend: "platformPermissions.supplierPayment via RequirePlatformPermission + AppShell nav",
      firestore: "hasSupplierPaymentAccess() on sp_* collections",
      storage: "hasSupplierPaymentStorageAccess() on supplier-payment/* paths",
    },
    allPass: false,
  };

  const authorisedCases = [
    {
      label: "authorised_production_user",
      email: AUTHORIZED_SUPPLIER_PAYMENT_EMAILS[0],
      password: EMULATOR_AUTH_PASSWORD,
    },
    {
      label: "emulator_test_user",
      email: EMULATOR_TEST_EMAIL,
      password: TEST_PASSWORD,
    },
  ];

  for (const testCase of authorisedCases) {
    const permissionFlag = await loadUserPermission(dbAdmin, testCase.email);
    const firestore = await tryReadSpSuppliers(auth, db, testCase.email, testCase.password);
    const pass = permissionFlag === true && firestore.ok && firestore.count > 0;
    report.authorisedTests.push({
      ...testCase,
      platformPermissionsSupplierPayment: permissionFlag,
      firestoreReadOk: firestore.ok,
      supplierCount: firestore.count,
      firestoreError: firestore.error,
      pass,
    });
  }

  const unauthorisedCases = [
    {
      label: "denial_test_user",
      email: EMULATOR_DENIED_TEST_EMAIL,
      password: EMULATOR_DENIED_TEST_PASSWORD,
    },
  ];

  for (const testCase of unauthorisedCases) {
    const permissionFlag = await loadUserPermission(dbAdmin, testCase.email);
    const firestore = await tryReadSpSuppliers(auth, db, testCase.email, testCase.password);
    const pass = permissionFlag === false && firestore.ok === false;
    report.unauthorisedTests.push({
      ...testCase,
      platformPermissionsSupplierPayment: permissionFlag,
      firestoreReadOk: firestore.ok,
      firestoreError: firestore.error,
      firestoreErrorCode: firestore.code,
      pass,
    });
  }

  report.allPass =
    report.migratedDataIntact &&
    report.authorisedTests.every((t) => t.pass) &&
    report.unauthorisedTests.every((t) => t.pass);

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");

  console.log("==================================================");
  console.log("SUPPLIER PAYMENT ACCESS — EMULATOR VERIFICATION");
  console.log("==================================================");
  console.log("Migrated data:", migratedCounts);
  console.log("Migrated data intact:", report.migratedDataIntact ? "YES" : "NO");
  console.log("");
  for (const t of report.authorisedTests) {
    console.log(
      `${t.pass ? "PASS" : "FAIL"} authorised ${t.email} | permission=${t.platformPermissionsSupplierPayment} | firestore=${t.firestoreReadOk} (${t.supplierCount} suppliers)`
    );
  }
  for (const t of report.unauthorisedTests) {
    console.log(
      `${t.pass ? "PASS" : "FAIL"} unauthorised ${t.email} | permission=${t.platformPermissionsSupplierPayment} | firestore denied=${!t.firestoreReadOk}`
    );
  }
  console.log("");
  console.log(`Overall: ${report.allPass ? "ALL CHECKS PASS" : "SOME CHECKS FAILED"}`);
  console.log(`Report: ${REPORT_PATH}`);

  if (!report.allPass) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
