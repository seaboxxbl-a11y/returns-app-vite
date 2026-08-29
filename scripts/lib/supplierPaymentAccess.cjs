/**
 * Supplier Payment access — authorised emails and emulator-only helpers.
 * Used by emulator setup/verify scripts only. Never targets production.
 */

/** Production-authorised Supplier Payment users (exact list). */
const AUTHORIZED_SUPPLIER_PAYMENT_EMAILS = [
  "acctseaboxx@gmail.com",
  "prisca@seaboxx.app",
  "sc@seaboxx.app",
  "sd@seaboxx.app",
  "yr@seaboxx.app",
  "customseaboxx@gmail.com",
];

/** Emulator-only development account (must NOT exist in production). */
const EMULATOR_TEST_EMAIL = "supplier-payment-test@local.test";

/** Emulator-only unauthorised test account for access denial tests. */
const EMULATOR_DENIED_TEST_EMAIL = "supplier-payment-denied-test@local.test";

const EMULATOR_DENIED_TEST_PASSWORD = "Seaboxx-Emulator-Denied-2026!";

function normalizeEmail(email) {
  return String(email ?? "")
    .trim()
    .toLowerCase();
}

function isEmulatorHost() {
  const host = process.env.FIRESTORE_EMULATOR_HOST || "";
  const normalized = host.toLowerCase();
  return (
    normalized.startsWith("127.0.0.1") || normalized.startsWith("localhost")
  );
}

function assertEmulatorOnly() {
  if (!isEmulatorHost()) {
    throw new Error(
      "REFUSED: This script only runs against the Firebase Emulator (FIRESTORE_EMULATOR_HOST=127.0.0.1:8080)."
    );
  }
}

function allowedSupplierPaymentEmails() {
  return new Set([
    ...AUTHORIZED_SUPPLIER_PAYMENT_EMAILS.map(normalizeEmail),
    normalizeEmail(EMULATOR_TEST_EMAIL),
  ]);
}

function isAuthorizedSupplierPaymentEmail(email) {
  return allowedSupplierPaymentEmails().has(normalizeEmail(email));
}

function mergeSupplierPaymentPermission(existingPermissions, enabled) {
  return {
    ...(existingPermissions && typeof existingPermissions === "object"
      ? existingPermissions
      : {}),
    supplierPayment: enabled === true,
  };
}

module.exports = {
  AUTHORIZED_SUPPLIER_PAYMENT_EMAILS,
  EMULATOR_TEST_EMAIL,
  EMULATOR_DENIED_TEST_EMAIL,
  EMULATOR_DENIED_TEST_PASSWORD,
  normalizeEmail,
  isEmulatorHost,
  assertEmulatorOnly,
  allowedSupplierPaymentEmails,
  isAuthorizedSupplierPaymentEmail,
  mergeSupplierPaymentPermission,
};
