/**
 * EMULATOR ONLY — configure Supplier Payment access for authorised users.
 *
 * - Grants platformPermissions.supplierPayment = true (merge) for 6 authorised emails
 * - Keeps supplier-payment-test@local.test for dev testing
 * - Revokes supplierPayment from all other emulator users
 * - Does NOT touch sp_* migrated data
 * - Does NOT target production
 *
 * Usage:
 *   npm run setup:emulator:supplier-payment-access
 */

const {
  AUTHORIZED_SUPPLIER_PAYMENT_EMAILS,
  EMULATOR_TEST_EMAIL,
  EMULATOR_DENIED_TEST_EMAIL,
  EMULATOR_DENIED_TEST_PASSWORD,
  normalizeEmail,
  assertEmulatorOnly,
  allowedSupplierPaymentEmails,
  isAuthorizedSupplierPaymentEmail,
  mergeSupplierPaymentPermission,
} = require("./lib/supplierPaymentAccess.cjs");

const PROJECT_ID = "seaboxx-returns";
const EMULATOR_AUTH_PASSWORD = "Seaboxx-Emulator-SP-2026!";

async function getOrCreateAuthUser(auth, email, displayName) {
  try {
    const existing = await auth.getUserByEmail(email);
    return existing;
  } catch (err) {
    if (err && typeof err === "object" && err.code === "auth/user-not-found") {
      return auth.createUser({
        email,
        password: EMULATOR_AUTH_PASSWORD,
        displayName,
        emailVerified: true,
      });
    }
    throw err;
  }
}

async function mergeUserSupplierPayment(db, FieldValue, uid, email, enabled) {
  const ref = db.collection("users").doc(uid);
  const snap = await ref.get();
  const existing = snap.exists ? snap.data() : {};
  const platformPermissions = mergeSupplierPaymentPermission(
    existing.platformPermissions,
    enabled
  );

  const payload = {
    email,
    platformPermissions,
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (!snap.exists) {
    payload.name = email.split("@")[0];
    payload.role = "admin";
    payload.active = true;
    payload.isActive = true;
    payload.notes = "Created by emulator Supplier Payment access setup";
    payload.createdAt = FieldValue.serverTimestamp();
  }

  await ref.set(payload, { merge: true });
  return { uid, email, enabled, hadDoc: snap.exists };
}

async function main() {
  assertEmulatorOnly();

  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  process.env.GCLOUD_PROJECT ??= PROJECT_ID;

  const { initializeApp, getApps } = await import("firebase-admin/app");
  const { getAuth } = await import("firebase-admin/auth");
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");

  if (!getApps().length) {
    initializeApp({ projectId: PROJECT_ID });
  }

  const auth = getAuth();
  const db = getFirestore();

  console.log("==================================================");
  console.log("SUPPLIER PAYMENT ACCESS — EMULATOR SETUP");
  console.log("==================================================");
  console.log(`Firestore: ${process.env.FIRESTORE_EMULATOR_HOST}`);
  console.log(`Auth:      ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
  console.log(`Project:   ${PROJECT_ID}`);
  console.log("Production: NO");
  console.log("");

  const report = {
    generatedAt: new Date().toISOString(),
    target: "emulator",
    granted: [],
    revoked: [],
    alreadyCorrect: [],
    unauthorisedWithAccess: [],
    errors: [],
  };

  const allowed = allowedSupplierPaymentEmails();

  for (const email of AUTHORIZED_SUPPLIER_PAYMENT_EMAILS) {
    try {
      const user = await getOrCreateAuthUser(auth, email, email.split("@")[0]);
      const result = await mergeUserSupplierPayment(
        db,
        FieldValue,
        user.uid,
        email,
        true
      );
      report.granted.push({ ...result, source: "authorised" });
      console.log(`GRANT  ${email} → users/${user.uid}`);
    } catch (err) {
      report.errors.push({
        email,
        error: err instanceof Error ? err.message : String(err),
      });
      console.error(`ERROR  ${email}:`, err.message || err);
    }
  }

  try {
    const testUser = await getOrCreateAuthUser(
      auth,
      EMULATOR_TEST_EMAIL,
      "TEST Supplier Payment User"
    );
    await mergeUserSupplierPayment(db, FieldValue, testUser.uid, EMULATOR_TEST_EMAIL, true);
    console.log(`GRANT  ${EMULATOR_TEST_EMAIL} → users/${testUser.uid} (emulator test)`);
    report.granted.push({
      uid: testUser.uid,
      email: EMULATOR_TEST_EMAIL,
      enabled: true,
      source: "emulator_test",
    });
  } catch (err) {
    report.errors.push({
      email: EMULATOR_TEST_EMAIL,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    const deniedUser = await getOrCreateAuthUser(
      auth,
      EMULATOR_DENIED_TEST_EMAIL,
      "TEST Denied User"
    );
    await auth.updateUser(deniedUser.uid, { password: EMULATOR_DENIED_TEST_PASSWORD });
    await mergeUserSupplierPayment(
      db,
      FieldValue,
      deniedUser.uid,
      EMULATOR_DENIED_TEST_EMAIL,
      false
    );
    console.log(`REVOKE ${EMULATOR_DENIED_TEST_EMAIL} → users/${deniedUser.uid} (denial test user)`);
    report.revoked.push({
      uid: deniedUser.uid,
      email: EMULATOR_DENIED_TEST_EMAIL,
      source: "denial_test_user",
    });
  } catch (err) {
    report.errors.push({
      email: EMULATOR_DENIED_TEST_EMAIL,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  const usersSnap = await db.collection("users").get();
  for (const doc of usersSnap.docs) {
    const data = doc.data() || {};
    const email = normalizeEmail(data.email);
    if (!email) continue;

    const hasAccess = data.platformPermissions?.supplierPayment === true;
    const shouldHaveAccess = allowed.has(email);

    if (hasAccess && !shouldHaveAccess) {
      report.unauthorisedWithAccess.push({ uid: doc.id, email });
      await mergeUserSupplierPayment(db, FieldValue, doc.id, data.email, false);
      report.revoked.push({ uid: doc.id, email, source: "cleanup" });
      console.log(`REVOKE ${email} → users/${doc.id} (was unauthorised)`);
    } else if (shouldHaveAccess && hasAccess) {
      report.alreadyCorrect.push({ uid: doc.id, email });
    } else if (!shouldHaveAccess && !hasAccess) {
      report.alreadyCorrect.push({ uid: doc.id, email, supplierPayment: false });
    }
  }

  const spCounts = {
    suppliers: (await db.collection("sp_suppliers").get()).size,
    invoices: (await db.collection("sp_invoices").get()).size,
    payments: (await db.collection("sp_payments").get()).size,
    adjustments: (await db.collection("sp_adjustments").get()).size,
    allocations: (await db.collection("sp_allocations").get()).size,
  };
  report.migratedDataCounts = spCounts;

  const fs = require("fs");
  const path = require("path");
  const reportPath = path.join(
    path.resolve(__dirname, ".."),
    "supplier-payment-access-setup-report.json"
  );
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");

  console.log("");
  console.log("Migrated data (unchanged):", spCounts);
  console.log(`Report: ${reportPath}`);
  console.log("");
  console.log(`Authorised users granted: ${AUTHORIZED_SUPPLIER_PAYMENT_EMAILS.length}`);
  console.log(`Unauthorised revocations: ${report.revoked.length}`);
  if (report.unauthorisedWithAccess.length > 0) {
    console.log("Previously unauthorised users with access (now revoked):");
    for (const row of report.unauthorisedWithAccess) {
      console.log(`  - ${row.email} (${row.uid})`);
    }
  }
  console.log("");
  console.log("Emulator password for authorised users:", EMULATOR_AUTH_PASSWORD);
  console.log("Denied test user:", EMULATOR_DENIED_TEST_EMAIL, "/", EMULATOR_DENIED_TEST_PASSWORD);

  if (report.errors.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
