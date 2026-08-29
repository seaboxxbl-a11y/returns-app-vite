/**
 * EMULATOR ONLY — seeds Supplier Payment test data into local Firebase emulators.
 *
 * SAFETY: Refuses to run unless FIRESTORE_EMULATOR_HOST points to localhost.
 * Never run against production.
 *
 * Prerequisites:
 *   1. npm run emulators   (Firestore, Auth, Storage)
 *   2. npm run seed:emulator
 */

import { createRequire } from "module";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const require = createRequire(import.meta.url);
const {
  EMULATOR_TEST_EMAIL,
  mergeSupplierPaymentPermission,
} = require("./lib/supplierPaymentAccess.cjs");

const PROJECT_ID = "seaboxx-returns";
const TEST_EMAIL = EMULATOR_TEST_EMAIL;
const TEST_PASSWORD = "Seaboxx-Emulator-Test-2026!";
const ACTOR = "emulator-seed";

/** Additional permissions for emulator test login (merged, not replaced). */
const EMULATOR_TEST_PERMISSIONS_TO_MERGE = {
  supplierPayment: true,
  dashboard: true,
  admin: true,
};

function parseArgs(argv) {
  return { withTestData: argv.includes("--with-test-data") };
}

function assertEmulatorOnly() {
  process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  process.env.FIREBASE_STORAGE_EMULATOR_HOST ??= "127.0.0.1:9199";

  const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
  if (!host) {
    console.error(
      "REFUSED: FIRESTORE_EMULATOR_HOST is not set to a localhost emulator."
    );
    process.exit(1);
  }
  const normalized = host.toLowerCase();
  if (
    !normalized.startsWith("127.0.0.1") &&
    !normalized.startsWith("localhost")
  ) {
    console.error(
      `REFUSED: FIRESTORE_EMULATOR_HOST="${host}" is not localhost.`
    );
    process.exit(1);
  }
  if (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== PROJECT_ID) {
    console.warn(
      `Warning: GCLOUD_PROJECT=${process.env.GCLOUD_PROJECT} (expected ${PROJECT_ID} for emulators).`
    );
  }
}

function isoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

async function ensureTestUser(auth, db) {
  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(TEST_EMAIL);
    await auth.updateUser(userRecord.uid, { password: TEST_PASSWORD });
    console.log(`Auth user exists: ${TEST_EMAIL} (${userRecord.uid})`);
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "auth/user-not-found") {
      userRecord = await auth.createUser({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        displayName: "TEST Supplier Payment User",
        emailVerified: true,
      });
      console.log(`Created Auth user: ${TEST_EMAIL} (${userRecord.uid})`);
    } else {
      throw err;
    }
  }

  const userRef = db.collection("users").doc(userRecord.uid);
  const existingUser = await userRef.get();
  const existingData = existingUser.exists ? existingUser.data() : {};
  const platformPermissions = mergeSupplierPaymentPermission(
    existingData.platformPermissions,
    true
  );
  Object.assign(platformPermissions, EMULATOR_TEST_PERMISSIONS_TO_MERGE);

  await userRef.set(
    {
      email: TEST_EMAIL,
      name: "TEST Supplier Payment User",
      role: existingData.role || "admin",
      active: existingData.active !== false,
      isActive: existingData.isActive !== false,
      platformPermissions,
      notes: "TEST — emulator seed only",
      ...(existingUser.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  const verify = await userRef.get();
  const perms = verify.data()?.platformPermissions;
  if (perms?.supplierPayment !== true) {
    throw new Error(
      `Failed to set platformPermissions.supplierPayment on users/${userRecord.uid}`
    );
  }

  return userRecord.uid;
}

async function seedSupplierPaymentData(db) {
  const batch = db.batch();
  const now = FieldValue.serverTimestamp();

  const supplierMhcsRef = db.collection("sp_suppliers").doc("test-supplier-mhcs");
  batch.set(supplierMhcsRef, {
    name: "TEST SUPPLIER - MHCS",
    code: "TEST-MHCS",
    country: "France",
    defaultCurrency: "EUR",
    defaultCreditDays: 45,
    contactName: "TEST Contact",
    email: "test-mhcs@local.test",
    phone: "+230 0000 0000",
    notes: "TEST — emulator seed data only",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  const supplierUsdRef = db.collection("sp_suppliers").doc("test-supplier-usd");
  batch.set(supplierUsdRef, {
    name: "TEST SUPPLIER - USD",
    code: "TEST-USD",
    country: "USA",
    defaultCurrency: "USD",
    defaultCreditDays: 30,
    contactName: "TEST USD Contact",
    email: "test-usd@local.test",
    phone: null,
    notes: "TEST — USD currency sample",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  const supplierEurRef = db.collection("sp_suppliers").doc("test-supplier-eur");
  batch.set(supplierEurRef, {
    name: "TEST SUPPLIER - EUR",
    code: "TEST-EUR",
    country: "Germany",
    defaultCurrency: "EUR",
    defaultCreditDays: 30,
    contactName: null,
    email: null,
    phone: null,
    notes: "TEST — minimal EUR supplier",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  await batch.commit();

  const mhcsId = supplierMhcsRef.id;
  const mhcsName = "TEST SUPPLIER - MHCS";

  const invoiceDefs = [
    {
      id: "test-inv-mhcs-opening",
      invoiceNumber: "TEST-INV-OPEN-001",
      invoiceDate: isoDate(2026, 6, 15),
      dueDate: isoDate(2026, 7, 30),
      amount: 5000,
      notes: "TEST — opening balance invoice (June)",
    },
    {
      id: "test-inv-mhcs-001",
      invoiceNumber: "TEST-560906396",
      invoiceDate: isoDate(2026, 8, 1),
      dueDate: isoDate(2026, 9, 15),
      amount: 15000,
      notes: "TEST — fully allocated in sample payment",
    },
    {
      id: "test-inv-mhcs-002",
      invoiceNumber: "TEST-560906410",
      invoiceDate: isoDate(2026, 8, 5),
      dueDate: isoDate(2026, 9, 20),
      amount: 10000,
      notes: "TEST — partially paid (7000 of 10000)",
    },
    {
      id: "test-inv-mhcs-003",
      invoiceNumber: "TEST-560906425",
      invoiceDate: isoDate(2026, 8, 8),
      dueDate: isoDate(2026, 9, 25),
      amount: 5000,
      notes: "TEST — partially paid (3000 of 5000)",
    },
  ];

  for (const inv of invoiceDefs) {
    await db.collection("sp_invoices").doc(inv.id).set({
      supplierId: mhcsId,
      supplierName: mhcsName,
      invoiceNumber: inv.invoiceNumber,
      purchaseOrderNumber: null,
      invoiceDate: inv.invoiceDate,
      amount: inv.amount,
      currency: "EUR",
      creditDays: 45,
      calculationStartDate: inv.invoiceDate,
      calculatedDueDate: inv.dueDate,
      dueDate: inv.dueDate,
      urgency: 1,
      notes: inv.notes,
      documentFilePath: null,
      documentFileUrl: null,
      status: "open",
      isActive: true,
      createdAt: now,
      updatedAt: now,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    });
  }

  await db.collection("sp_adjustments").doc("test-cn-mhcs-001").set({
    supplierId: mhcsId,
    supplierName: mhcsName,
    type: "credit_note",
    referenceNumber: "TEST-CN-001",
    date: isoDate(2026, 8, 10),
    amount: 2000,
    currency: "EUR",
    notes: "TEST — credit note",
    documentFilePath: null,
    documentFileUrl: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  await db.collection("sp_adjustments").doc("test-gift-mhcs-001").set({
    supplierId: mhcsId,
    supplierName: mhcsName,
    type: "gift",
    referenceNumber: "TEST-GIFT-001",
    date: isoDate(2026, 8, 12),
    amount: 500,
    currency: "EUR",
    notes: "TEST — gift / cadeau",
    documentFilePath: null,
    documentFileUrl: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  const paymentId = "test-payment-mhcs-001";
  const paymentAmount = 30000;
  const allocatedTotal = 25000;

  await db.collection("sp_payments").doc(paymentId).set({
    supplierId: mhcsId,
    supplierName: mhcsName,
    paymentDate: isoDate(2026, 8, 20),
    amount: paymentAmount,
    currency: "EUR",
    paidVia: "MCB IB",
    paymentReference: "TEST-PAY-001",
    notes: "TEST — 25000 allocated, 5000 unallocated",
    paymentProofFilePath: null,
    paymentProofFileUrl: null,
    allocatedAmount: allocatedTotal,
    status: "active",
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  const allocationDefs = [
    { id: "test-alloc-001", invoiceId: "test-inv-mhcs-001", amount: 15000 },
    { id: "test-alloc-002", invoiceId: "test-inv-mhcs-002", amount: 7000 },
    { id: "test-alloc-003", invoiceId: "test-inv-mhcs-003", amount: 3000 },
  ];

  for (const alloc of allocationDefs) {
    await db.collection("sp_allocations").doc(alloc.id).set({
      paymentId,
      supplierId: mhcsId,
      invoiceId: alloc.invoiceId,
      amount: alloc.amount,
      currency: "EUR",
      status: "active",
      createdAt: now,
      updatedAt: now,
      createdBy: ACTOR,
      updatedBy: ACTOR,
    });
  }

  await db.collection("sp_invoices").doc("test-inv-usd-001").set({
    supplierId: supplierUsdRef.id,
    supplierName: "TEST SUPPLIER - USD",
    invoiceNumber: "TEST-USD-INV-001",
    purchaseOrderNumber: null,
    invoiceDate: isoDate(2026, 8, 1),
    amount: 1200,
    currency: "USD",
    creditDays: 30,
    calculationStartDate: isoDate(2026, 8, 1),
    calculatedDueDate: isoDate(2026, 9, 1),
    dueDate: isoDate(2026, 9, 1),
    urgency: 1,
    notes: "TEST — USD invoice for multi-currency statement",
    documentFilePath: null,
    documentFileUrl: null,
    status: "open",
    isActive: true,
    createdAt: now,
    updatedAt: now,
    createdBy: ACTOR,
    updatedBy: ACTOR,
  });

  console.log("Seeded Supplier Payment TEST data:");
  console.log(`  - ${mhcsName}: 4 invoices, 1 credit note, 1 gift, 1 payment, 3 allocations`);
  console.log("  - TEST SUPPLIER - USD: 1 invoice");
  console.log("  - TEST SUPPLIER - EUR: supplier only");
  console.log(`  - Payment TEST-PAY-001: EUR ${paymentAmount} (${allocatedTotal} allocated, 5000 unallocated)`);
}

async function main() {
  const { withTestData } = parseArgs(process.argv);
  assertEmulatorOnly();

  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
  process.env.GCLOUD_PROJECT ??= PROJECT_ID;

  if (!getApps().length) {
    initializeApp({ projectId: PROJECT_ID });
  }

  const auth = getAuth();
  const db = getFirestore();

  console.log(`Target: Firestore emulator at ${process.env.FIRESTORE_EMULATOR_HOST}`);
  console.log(`Target: Auth emulator at ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
  console.log(`Mode: ${withTestData ? "user profile + TEST supplier data" : "user profile only"}`);

  const uid = await ensureTestUser(auth, db);

  if (withTestData) {
    await seedSupplierPaymentData(db);
  } else {
    console.log("Skipped TEST sp_* seed data (use --with-test-data to add sample suppliers).");
  }

  console.log("\nEmulator seed complete.");
  console.log(`Test login: ${TEST_EMAIL}`);
  console.log(`Password:   ${TEST_PASSWORD}`);
  console.log(`User doc:   users/${uid}`);
  console.log(`platformPermissions.supplierPayment: true`);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
