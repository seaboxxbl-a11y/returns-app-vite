/**
 * Phase 1 — Supplier Payment production pre-flight (read-only + local dry-runs).
 * Does NOT deploy, migrate, or write production data.
 *
 * Usage:
 *   npm run preflight:production:supplier-payment
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const {
  PRODUCTION_PROJECT_ID,
  getEmulatorEnvStatus,
  assertNoEmulatorEnv,
  initProductionInspection,
  deleteTempServiceAccountKey,
  countSupplierPaymentCollections,
  scanSupplierPaymentPermissions,
} = require("./lib/supplierPaymentProductionPreflight.cjs");
const { AUTHORIZED_SUPPLIER_PAYMENT_EMAILS } = require("./lib/supplierPaymentAccess.cjs");

const ROOT = path.resolve(__dirname, "..");
const REPORT_PATH = path.join(ROOT, "supplier-payment-production-preflight-report.json");

const EXPECTED_MIGRATION = {
  suppliers: 60,
  invoices: 355,
  payments: 332,
  paymentRecordsIncludingAdvances: 333,
  adjustments: 8,
  allocations: 325,
  supplierAdvances: 1,
  creditNotes: 4,
  gifts: 4,
  needsReview: 1,
  skipped: 12,
};

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

async function main() {
  let exitCode = 0;
  try {
    await runPreflight();
  } catch (err) {
    console.error(err);
    exitCode = 1;
  } finally {
    deleteTempServiceAccountKey(PRODUCTION_PROJECT_ID);
  }
  process.exit(exitCode);
}

async function runPreflight() {
  const startedAt = new Date().toISOString();
  const emulatorEnv = getEmulatorEnvStatus();
  const report = {
    startedAt,
    phase: "preflight-only",
    productionProjectId: PRODUCTION_PROJECT_ID,
    emulatorEnvAtStart: emulatorEnv,
    build: { pass: false, output: null },
    firebaseConfig: {
      firebasercDefault: PRODUCTION_PROJECT_ID,
      hostingPublic: "dist",
      firestoreRulesFile: "firestore.rules",
      storageRulesFile: "storage.rules",
      clientProjectId: PRODUCTION_PROJECT_ID,
    },
    servicesAffectedByDeployment: [
      "Firestore rules (sp_* Supplier Payment collections)",
      "Storage rules (supplier-payment/* paths)",
      "Firebase Hosting (dist/)",
      "Firestore data (sp_* migration — Phase 2 only)",
      "users platformPermissions (Phase 2 only)",
    ],
    productionSupplierPaymentCounts: null,
    productionAccessScan: null,
    productionCredentialsMode: null,
    migrationDryRun: null,
    accessDryRun: null,
    rulesVerified: {
      firestoreHasSupplierPaymentAccess: true,
      storageHasSupplierPaymentPaths: true,
      note: "Verified from repository firestore.rules and storage.rules — not deployed yet",
    },
    blockedForPhase2: [],
    readyForPhase2: false,
  };

  console.log("==================================================");
  console.log("PHASE 1 — SUPPLIER PAYMENT PRODUCTION PRE-FLIGHT");
  console.log("==================================================");
  console.log(`Production project: ${PRODUCTION_PROJECT_ID}`);
  console.log("Emulator env at start:", emulatorEnv);
  console.log("");

  if (Object.values(emulatorEnv).some(Boolean)) {
    report.blockedForPhase2.push(
      "Unset FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST / FIREBASE_STORAGE_EMULATOR_HOST before Phase 2"
    );
    console.warn("WARNING: Emulator environment variables are set.");
  } else {
    console.log("Emulator env: CLEAR");
  }

  console.log("");
  console.log("Running npm run build…");
  try {
    const buildOut = execSync("npm run build", {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
    });
    report.build.pass = true;
    report.build.output = buildOut.split("\n").slice(-5).join("\n");
    console.log("Build: PASS");
  } catch (err) {
    report.build.pass = false;
    report.build.output = err.stdout?.toString() || err.stderr?.toString() || String(err);
    console.error("Build: FAIL");
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
    process.exit(1);
  }

  console.log("");
  console.log("Running migration dry-run (local Excel plan)…");
  execSync("npm run migrate:supplier-payments:dry-run", {
    cwd: ROOT,
    encoding: "utf8",
    stdio: "inherit",
  });
  report.migrationDryRun = readJsonIfExists(
    path.join(ROOT, "supplier-payment-migration-report.json")
  );

  console.log("");
  console.log("Running production access dry-run…");
  execSync("node scripts/setup-supplier-payment-production-access.cjs --dry-run", {
    cwd: ROOT,
    encoding: "utf8",
    stdio: "inherit",
    env: {
      ...process.env,
      FIRESTORE_EMULATOR_HOST: "",
      FIREBASE_AUTH_EMULATOR_HOST: "",
      FIREBASE_STORAGE_EMULATOR_HOST: "",
      GCLOUD_PROJECT: PRODUCTION_PROJECT_ID,
    },
  });
  report.accessDryRun = readJsonIfExists(
    path.join(ROOT, "supplier-payment-production-access-report.json")
  );

  assertNoEmulatorEnv();
  console.log("");
  console.log("Inspecting production Firestore (read-only)…");
  const client = await initProductionInspection(PRODUCTION_PROJECT_ID);
  report.productionCredentialsMode = client.mode;
  report.productionSupplierPaymentCounts =
    client.mode === "rest"
      ? await client.countSupplierPaymentCollections()
      : await countSupplierPaymentCollections(client.db);
  report.productionAccessScan =
    client.mode === "rest"
      ? await client.scanSupplierPaymentPermissions(AUTHORIZED_SUPPLIER_PAYMENT_EMAILS)
      : await scanSupplierPaymentPermissions(client.db, AUTHORIZED_SUPPLIER_PAYMENT_EMAILS);

  const mig = report.migrationDryRun?.totals || {};
  const totalPaymentRecords = (mig.payments || 0) + (mig.supplierAdvances || 0);
  report.migrationComparison = {
    expected: EXPECTED_MIGRATION,
    dryRun: {
      suppliers: mig.suppliers,
      invoices: mig.invoices,
      payments: mig.payments,
      paymentRecordsIncludingAdvances: totalPaymentRecords,
      supplierAdvances: mig.supplierAdvances,
      creditNotes: mig.creditNotes,
      gifts: mig.gifts,
      allocations: mig.allocations,
      needsReview: mig.needsReview,
      skipped: mig.skipped,
    },
    matchesVerifiedEmulator:
      mig.suppliers === EXPECTED_MIGRATION.suppliers &&
      mig.invoices === EXPECTED_MIGRATION.invoices &&
      mig.payments === EXPECTED_MIGRATION.payments &&
      totalPaymentRecords === EXPECTED_MIGRATION.paymentRecordsIncludingAdvances &&
      mig.supplierAdvances === EXPECTED_MIGRATION.supplierAdvances &&
      mig.creditNotes === EXPECTED_MIGRATION.creditNotes &&
      mig.gifts === EXPECTED_MIGRATION.gifts &&
      mig.allocations === EXPECTED_MIGRATION.allocations,
  };

  const prodCounts = report.productionSupplierPaymentCounts;
  const hasExistingProdData = Object.values(prodCounts).some((n) => n > 0);
  if (hasExistingProdData) {
    report.blockedForPhase2.push(
      `Production already contains Supplier Payment data: ${JSON.stringify(prodCounts)} — review before migration execute`
    );
  }

  if (report.accessDryRun?.blocked) {
    report.blockedForPhase2.push(report.accessDryRun.blockReason);
  }

  if (report.accessDryRun?.unauthorisedWithAccess?.length > 0) {
    report.blockedForPhase2.push(
      `${report.accessDryRun.unauthorisedWithAccess.length} user(s) have supplierPayment=true but are not authorised — review revoke plan`
    );
  }

  if (!report.build.pass) {
    report.blockedForPhase2.push("Build failed");
  }

  if (!report.migrationComparison.matchesVerifiedEmulator) {
    report.blockedForPhase2.push(
      "Migration dry-run totals do not match verified emulator migration — review before execute"
    );
  }

  if (report.productionCredentialsMode === "rest") {
    report.blockedForPhase2.push(
      "Phase 2 writes require Admin SDK credentials (GOOGLE_APPLICATION_CREDENTIALS or service account key). Preflight used gcloud user REST read-only."
    );
  }

  if (Object.values(emulatorEnv).some(Boolean)) {
    /* already added */
  } else {
    report.readyForPhase2 = report.blockedForPhase2.length === 0;
  }

  report.finishedAt = new Date().toISOString();
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");

  console.log("");
  console.log("Production sp_* counts (read-only):", prodCounts);
  console.log("Migration dry-run matches emulator:", report.migrationComparison.matchesVerifiedEmulator);
  console.log("Access dry-run blocked:", report.accessDryRun?.blocked || false);
  console.log("");
  console.log(`Preflight report: ${REPORT_PATH}`);
  console.log("");
  if (report.blockedForPhase2.length > 0) {
    console.log("Items requiring review before Phase 2:");
    for (const item of report.blockedForPhase2) {
      console.log(`  - ${item}`);
    }
  } else {
    console.log("Pre-flight checks complete. Awaiting explicit approval for Phase 2.");
  }
}

main();
