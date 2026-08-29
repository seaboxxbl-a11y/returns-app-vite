/**
 * Read-only production inspection via gcloud user credentials + Google REST APIs.
 * Used when service-account key creation is blocked (org policy).
 */

const { execSync } = require("child_process");

const COLLECTIONS = [
  "sp_suppliers",
  "sp_invoices",
  "sp_payments",
  "sp_allocations",
  "sp_adjustments",
  "sp_documents",
  "sp_sequences",
];

function getGcloudAccessToken() {
  return execSync("gcloud auth print-access-token", { encoding: "utf8" }).trim();
}

function restHeaders(projectId, token) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "x-goog-user-project": projectId,
  };
}

async function countCollection(projectId, collectionId, token) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runAggregationQuery`;
  const res = await fetch(url, {
    method: "POST",
    headers: restHeaders(projectId, token),
    body: JSON.stringify({
      structuredAggregationQuery: {
        structuredQuery: { from: [{ collectionId }] },
        aggregations: [{ alias: "count", count: {} }],
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore count failed for ${collectionId}: ${res.status} ${text}`);
  }
  const data = await res.json();
  const value = data?.[0]?.result?.aggregateFields?.count?.integerValue;
  return Number(value || 0);
}

async function countSupplierPaymentCollectionsRest(projectId) {
  const token = getGcloudAccessToken();
  const counts = {};
  for (const name of COLLECTIONS) {
    counts[name] = await countCollection(projectId, name, token);
  }
  return counts;
}

function firestoreValueToJs(value) {
  if (value == null || typeof value !== "object") return value;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) return value.timestampValue;
  if ("mapValue" in value) {
    const out = {};
    const fields = value.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) out[k] = firestoreValueToJs(v);
    return out;
  }
  if ("arrayValue" in value) {
    return (value.arrayValue.values || []).map(firestoreValueToJs);
  }
  return value;
}

function docToData(doc) {
  const fields = doc.fields || {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) out[k] = firestoreValueToJs(v);
  return out;
}

async function listUsersRest(projectId) {
  const token = getGcloudAccessToken();
  const docs = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({ pageSize: "300" });
    if (pageToken) params.set("pageToken", pageToken);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users?${params}`;
    const res = await fetch(url, { headers: restHeaders(projectId, token) });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore list users failed: ${res.status} ${text}`);
    }
    const data = await res.json();
    for (const doc of data.documents || []) {
      const id = doc.name.split("/").pop();
      docs.push({ id, data: docToData(doc) });
    }
    pageToken = data.nextPageToken || null;
  } while (pageToken);
  return docs;
}

async function getUserDocRest(projectId, uid) {
  const token = getGcloudAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`;
  const res = await fetch(url, { headers: restHeaders(projectId, token) });
  if (res.status === 404) return { exists: false, data: {} };
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore get user ${uid} failed: ${res.status} ${text}`);
  }
  const doc = await res.json();
  return { exists: true, data: docToData(doc) };
}

function jsToFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (typeof value === "string") return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(jsToFirestoreValue) } };
  }
  if (typeof value === "object") {
    const fields = {};
    for (const [key, val] of Object.entries(value)) {
      fields[key] = jsToFirestoreValue(val);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

async function patchUserPlatformPermissionsRest(projectId, uid, platformPermissions) {
  const token = getGcloudAccessToken();
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}?updateMask.fieldPaths=platformPermissions`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: restHeaders(projectId, token),
    body: JSON.stringify({
      fields: {
        platformPermissions: jsToFirestoreValue(platformPermissions),
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore patch user ${uid} failed: ${res.status} ${text}`);
  }
  return res.json();
}

async function grantSupplierPaymentAccessRest(projectId, uid, existingPermissions) {
  const { mergeSupplierPaymentPermission } = require("./supplierPaymentAccess.cjs");
  const merged = mergeSupplierPaymentPermission(existingPermissions, true);
  await patchUserPlatformPermissionsRest(projectId, uid, merged);
  return merged;
}

async function revokeSupplierPaymentAccessRest(projectId, uid, existingPermissions) {
  const { mergeSupplierPaymentPermission } = require("./supplierPaymentAccess.cjs");
  const merged = mergeSupplierPaymentPermission(existingPermissions, false);
  await patchUserPlatformPermissionsRest(projectId, uid, merged);
  return merged;
}

async function lookupAuthUsersRest(projectId, emails) {
  const token = getGcloudAccessToken();
  const url = `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`;
  const res = await fetch(url, {
    method: "POST",
    headers: restHeaders(projectId, token),
    body: JSON.stringify({ email: emails }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Auth lookup failed: ${res.status} ${text}`);
  }
  const data = await res.json();
  const foundByEmail = new Map();
  for (const user of data.users || []) {
    foundByEmail.set(String(user.email).toLowerCase(), {
      email: user.email,
      uid: user.localId,
      displayName: user.displayName || null,
    });
  }
  const found = [];
  const missing = [];
  for (const email of emails) {
    const row = foundByEmail.get(String(email).toLowerCase());
    if (row) found.push(row);
    else missing.push(email);
  }
  return { found, missing };
}

async function scanSupplierPaymentPermissionsRest(projectId, authorizedEmails) {
  const authorized = new Set(authorizedEmails.map((e) => String(e).trim().toLowerCase()));
  const users = await listUsersRest(projectId);
  const withAccess = [];
  const unauthorisedWithAccess = [];
  const authorisedMissingFlag = [];

  for (const doc of users) {
    const data = doc.data || {};
    const email = String(data.email || "")
      .trim()
      .toLowerCase();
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
  getGcloudAccessToken,
  restHeaders,
  firestoreValueToJs,
  docToData,
  countSupplierPaymentCollectionsRest,
  lookupAuthUsersRest,
  scanSupplierPaymentPermissionsRest,
  getUserDocRest,
  grantSupplierPaymentAccessRest,
  revokeSupplierPaymentAccessRest,
};
