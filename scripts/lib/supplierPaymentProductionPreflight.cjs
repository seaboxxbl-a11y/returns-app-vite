/**
 * Production pre-flight helpers for Supplier Payment deployment.
 * Read-only inspection and safety guards — no writes unless explicitly enabled.
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const PRODUCTION_PROJECT_ID = "seaboxx-returns";
const PRODUCTION_SERVICE_ACCOUNT =
  "firebase-adminsdk-fbsvc@seaboxx-returns.iam.gserviceaccount.com";
const TEMP_KEY_PATH = path.join(
  process.env.TEMP || process.env.TMP || "/tmp",
  "sa-firebase-adminsdk-supplier-payment-temp.json"
);

let tempKeyId = null;

function normalizeEmail(email) {
  return String(email ?? "")
    .trim()
    .toLowerCase();
}

function getEmulatorEnvStatus() {
  return {
    firestore: process.env.FIRESTORE_EMULATOR_HOST || null,
    auth: process.env.FIREBASE_AUTH_EMULATOR_HOST || null,
    storage: process.env.FIREBASE_STORAGE_EMULATOR_HOST || null,
  };
}

function assertNoEmulatorEnv() {
  const env = getEmulatorEnvStatus();
  const active = Object.entries(env).filter(([, v]) => v != null && v !== "");
  if (active.length > 0) {
    throw new Error(
      "REFUSED: Emulator environment variables are set. Unset before production operations:\n" +
        active.map(([k, v]) => `  ${k}=${v}`).join("\n")
    );
  }
}

function assertProductionProject(expectedProjectId = PRODUCTION_PROJECT_ID) {
  assertNoEmulatorEnv();
  const project =
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.FIREBASE_CONFIG?.projectId ||
    expectedProjectId;
  if (project !== expectedProjectId) {
    throw new Error(
      `REFUSED: Expected production project "${expectedProjectId}" but got "${project}".`
    );
  }
  return expectedProjectId;
}

function runGcloud(cmd) {
  return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function createTempServiceAccountKey(projectId = PRODUCTION_PROJECT_ID) {
  if (fs.existsSync(TEMP_KEY_PATH)) fs.unlinkSync(TEMP_KEY_PATH);
  runGcloud(
    `gcloud iam service-accounts keys create "${TEMP_KEY_PATH}" --iam-account=${PRODUCTION_SERVICE_ACCOUNT} --project=${projectId}`
  );
  const keyJson = JSON.parse(fs.readFileSync(TEMP_KEY_PATH, "utf8"));
  tempKeyId = keyJson.private_key_id;
  return keyJson;
}

function deleteTempServiceAccountKey(projectId = PRODUCTION_PROJECT_ID) {
  if (tempKeyId) {
    try {
      runGcloud(
        `gcloud iam service-accounts keys delete ${tempKeyId} --iam-account=${PRODUCTION_SERVICE_ACCOUNT} --project=${projectId} --quiet`
      );
    } catch (err) {
      console.warn(
        "WARN: failed to delete temp service account key",
        tempKeyId,
        err instanceof Error ? err.message : String(err)
      );
    }
    tempKeyId = null;
  }
  try {
    if (fs.existsSync(TEMP_KEY_PATH)) fs.unlinkSync(TEMP_KEY_PATH);
  } catch (_) {
    /* ignore */
  }
}

async function initProductionAdmin(projectId = PRODUCTION_PROJECT_ID) {
  assertProductionProject(projectId);
  const { initializeApp, getApps, cert } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { getAuth } = await import("firebase-admin/auth");

  if (!getApps().length) {
    let credential = null;
    const explicitCredsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (explicitCredsPath && fs.existsSync(explicitCredsPath)) {
      credential = cert(require(explicitCredsPath));
    } else {
      try {
        const sa = createTempServiceAccountKey(projectId);
        credential = cert(sa);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const error = new Error(
          `Production Admin SDK init failed (service account key creation blocked or unavailable).\n` +
            `For read-only preflight, scripts fall back to gcloud user REST APIs.\n` +
            `For Phase 2 writes, set GOOGLE_APPLICATION_CREDENTIALS to a service account key file ` +
            `or ensure gcloud can create keys for ${PRODUCTION_SERVICE_ACCOUNT}.\n` +
            `Original error: ${message}`
        );
        error.code = "PRODUCTION_ADMIN_CREDENTIALS_UNAVAILABLE";
        throw error;
      }
    }
    initializeApp({ credential, projectId });
  }

  return {
    projectId,
    mode: "admin",
    canWrite: true,
    db: getFirestore(),
    auth: getAuth(),
  };
}

async function initProductionInspection(projectId = PRODUCTION_PROJECT_ID) {
  assertProductionProject(projectId);
  try {
    return await initProductionAdmin(projectId);
  } catch (err) {
    if (err && typeof err === "object" && err.code !== "PRODUCTION_ADMIN_CREDENTIALS_UNAVAILABLE") {
      throw err;
    }
    const readOnly = require("./supplierPaymentProductionReadOnly.cjs");
    console.warn(
      "Using gcloud user credentials via REST (read-only). Phase 2 writes require Admin SDK credentials."
    );
    return {
      projectId,
      mode: "rest",
      canWrite: false,
      countSupplierPaymentCollections: () =>
        readOnly.countSupplierPaymentCollectionsRest(projectId),
      scanSupplierPaymentPermissions: (emails) =>
        readOnly.scanSupplierPaymentPermissionsRest(projectId, emails),
      lookupAuthUsers: (emails) => readOnly.lookupAuthUsersRest(projectId, emails),
      getUserDoc: (uid) => readOnly.getUserDocRest(projectId, uid),
    };
  }
}

async function initProductionAccessClient(projectId = PRODUCTION_PROJECT_ID, { write = false } = {}) {
  assertProductionProject(projectId);
  if (write) {
    try {
      return await initProductionAdmin(projectId);
    } catch (err) {
      if (err && typeof err === "object" && err.code !== "PRODUCTION_ADMIN_CREDENTIALS_UNAVAILABLE") {
        throw err;
      }
    }
    const readOnly = require("./supplierPaymentProductionReadOnly.cjs");
    console.warn(
      "Admin SDK unavailable — using gcloud user Firestore REST merge writes (platformPermissions only)."
    );
    return {
      projectId,
      mode: "rest-write",
      canWrite: true,
      countSupplierPaymentCollections: () =>
        readOnly.countSupplierPaymentCollectionsRest(projectId),
      scanSupplierPaymentPermissions: (emails) =>
        readOnly.scanSupplierPaymentPermissionsRest(projectId, emails),
      lookupAuthUsers: (emails) => readOnly.lookupAuthUsersRest(projectId, emails),
      getUserDoc: (uid) => readOnly.getUserDocRest(projectId, uid),
      grantSupplierPayment: async (uid, existingPermissions) =>
        readOnly.grantSupplierPaymentAccessRest(projectId, uid, existingPermissions),
      revokeSupplierPayment: async (uid, existingPermissions) =>
        readOnly.revokeSupplierPaymentAccessRest(projectId, uid, existingPermissions),
    };
  }
  return initProductionInspection(projectId);
}

async function countSupplierPaymentCollections(db) {
  const names = [
    "sp_suppliers",
    "sp_invoices",
    "sp_payments",
    "sp_allocations",
    "sp_adjustments",
    "sp_documents",
    "sp_sequences",
  ];
  const counts = {};
  for (const name of names) {
    const snap = await db.collection(name).count().get();
    counts[name] = snap.data().count;
  }
  return counts;
}

async function scanSupplierPaymentPermissions(db, authorizedEmails) {
  const authorized = new Set(authorizedEmails.map(normalizeEmail));
  const snap = await db.collection("users").get();
  const withAccess = [];
  const unauthorisedWithAccess = [];
  const authorisedMissingFlag = [];

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const email = normalizeEmail(data.email);
    if (!email) continue;
    const hasFlag = data.platformPermissions?.supplierPayment === true;
    if (hasFlag) {
      withAccess.push({ uid: doc.id, email, role: data.role || null });
      if (!authorized.has(email)) {
        unauthorisedWithAccess.push({ uid: doc.id, email, role: data.role || null });
      }
    } else if (authorized.has(email)) {
      authorisedMissingFlag.push({ uid: doc.id, email, role: data.role || null });
    }
  }

  return { withAccess, unauthorisedWithAccess, authorisedMissingFlag };
}

module.exports = {
  PRODUCTION_PROJECT_ID,
  PRODUCTION_SERVICE_ACCOUNT,
  normalizeEmail,
  getEmulatorEnvStatus,
  assertNoEmulatorEnv,
  assertProductionProject,
  initProductionAdmin,
  initProductionInspection,
  initProductionAccessClient,
  deleteTempServiceAccountKey,
  countSupplierPaymentCollections,
  scanSupplierPaymentPermissions,
};
