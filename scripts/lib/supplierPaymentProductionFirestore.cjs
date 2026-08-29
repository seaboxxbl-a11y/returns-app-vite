/**
 * Production Firestore writes via gcloud user REST API.
 * Create-only with exists=false precondition for idempotency.
 */

const { getGcloudAccessToken, restHeaders } = require("./supplierPaymentProductionReadOnly.cjs");

function jsToFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (value === "__SERVER_TIMESTAMP__") {
    return { timestampValue: new Date().toISOString() };
  }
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

function docPath(projectId, collection, docId) {
  return `projects/${projectId}/databases/(default)/documents/${collection}/${docId}`;
}

async function documentExists(projectId, collection, docId) {
  const token = getGcloudAccessToken();
  const url = `https://firestore.googleapis.com/v1/${docPath(projectId, collection, docId)}`;
  const res = await fetch(url, { headers: restHeaders(projectId, token) });
  if (res.status === 404) return false;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore exists check failed ${collection}/${docId}: ${res.status} ${text}`);
  }
  return true;
}

async function createDocumentIfNotExists(projectId, collection, docId, data) {
  const exists = await documentExists(projectId, collection, docId);
  if (exists) return { created: false, skipped: true };

  const token = getGcloudAccessToken();
  const url = `https://firestore.googleapis.com/v1/${docPath(projectId, collection, docId)}`;
  const fields = {};
  for (const [key, value] of Object.entries(data)) {
    fields[key] = jsToFirestoreValue(value);
  }

  const res = await fetch(url, {
    method: "PATCH",
    headers: restHeaders(projectId, token),
    body: JSON.stringify({ fields }),
  });

  if (res.status === 409 || res.status === 400) {
    return { created: false, skipped: true };
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Firestore create failed ${collection}/${docId}: ${res.status} ${text}`);
  }
  return { created: true, skipped: false };
}

async function listCollectionDocuments(projectId, collectionId) {
  const token = getGcloudAccessToken();
  const docs = [];
  let pageToken = null;
  do {
    const params = new URLSearchParams({ pageSize: "500" });
    if (pageToken) params.set("pageToken", pageToken);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionId}?${params}`;
    const res = await fetch(url, { headers: restHeaders(projectId, token) });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore list ${collectionId} failed: ${res.status} ${text}`);
    }
    const data = await res.json();
    for (const doc of data.documents || []) {
      docs.push({
        id: doc.name.split("/").pop(),
        fields: doc.fields || {},
      });
    }
    pageToken = data.nextPageToken || null;
  } while (pageToken);
  return docs;
}

async function listCollectionAsData(projectId, collectionId) {
  const { docToData } = require("./supplierPaymentProductionReadOnly.cjs");
  const docs = await listCollectionDocuments(projectId, collectionId);
  return docs.map((doc) => ({ id: doc.id, ...docToData(doc) }));
}

module.exports = {
  jsToFirestoreValue,
  documentExists,
  createDocumentIfNotExists,
  listCollectionDocuments,
  listCollectionAsData,
};
