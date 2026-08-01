/**
 * Relevé matching preview (Sprint 3.2 / 3.3).
 *
 * Resolves Invoice Number → Client Code via cc_invoiceClientLinks,
 * then Client Code → Reference Customer via cc_referenceCustomers.
 *
 * READ ONLY — no writes to any collection.
 */

import { doc, getDoc, type DocumentData } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../services/collections";
import type {
  ReleveCompteMatchRow,
  ReleveCompteParsedRow,
} from "../types/releveCompteImport";
import { toSafeDocId } from "./canalDeVentePersist";

const READ_CHUNK = 50;

/** Exact unmatched reasons shown in the inspector. */
export type UnmatchedReason =
  | "Invoice not found in cc_invoiceClientLinks"
  | "Invoice link has empty Client Code"
  | "Client Code not found in cc_referenceCustomers"
  | "Missing invoice number"
  | "Invalid invoice number"
  | "Missing required fields";

async function fetchDocsByIds(
  collectionName: string,
  ids: string[]
): Promise<Map<string, DocumentData>> {
  const result = new Map<string, DocumentData>();
  const unique = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < unique.length; i += READ_CHUNK) {
    const slice = unique.slice(i, i + READ_CHUNK);
    await Promise.all(
      slice.map(async (id) => {
        const snap = await getDoc(doc(db, collectionName, id));
        if (snap.exists()) result.set(id, snap.data());
      })
    );
  }
  return result;
}

function baseRowFields(row: ReleveCompteParsedRow) {
  return {
    rowNumber: row.rowNumber,
    invoiceNumber: row.invoiceNumber,
    customerName: row.customerName,
    documentType: row.documentType,
    dueDate: row.dueDate ?? "",
    amount: row.outstandingAmount,
  };
}

function isInvalidInvoiceNumber(invoiceNumber: string): boolean {
  const t = invoiceNumber.trim();
  if (!t) return false;
  // Reject placeholder / non-document tokens
  if (/^(n\/?a|null|undefined|-|_)$/i.test(t)) return true;
  if (t.length < 2) return true;
  return false;
}

export interface ReleveMatchPreviewResult {
  rows: ReleveCompteMatchRow[];
  unmatchedRows: ReleveCompteMatchRow[];
  invoicesMatched: number;
  invoicesUnmatched: number;
  uniqueCustomers: number;
  duplicateInvoices: number;
  readyToImport: number;
  skipped: number;
  matchPercentage: number;
  topUnmatchedReasons: Array<{ reason: string; count: number }>;
}

/**
 * Build a read-only match preview for parsed Relevé rows.
 * Never uses Customer Name for matching.
 */
export async function buildReleveMatchPreview(
  parsedRows: ReleveCompteParsedRow[],
  opts?: { skippedFromParse?: number; duplicatesInFile?: number }
): Promise<ReleveMatchPreviewResult> {
  const skipped = opts?.skippedFromParse ?? 0;
  const duplicateInvoices = opts?.duplicatesInFile ?? 0;

  const linkIds = [
    ...new Set(
      parsedRows
        .filter((r) => r.invoiceNumber)
        .map((r) => toSafeDocId(r.invoiceNumber))
    ),
  ];
  const links = await fetchDocsByIds(
    CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks,
    linkIds
  );

  const clientCodesFromLinks = new Set<string>();
  for (const data of links.values()) {
    if (typeof data.clientCode === "string" && data.clientCode.trim()) {
      clientCodesFromLinks.add(data.clientCode.trim());
    }
  }
  for (const row of parsedRows) {
    if (row.clientCode.trim()) clientCodesFromLinks.add(row.clientCode.trim());
  }

  const refs = await fetchDocsByIds(
    CREDIT_CONTROL_COLLECTIONS.referenceCustomers,
    [...clientCodesFromLinks].map((c) => toSafeDocId(c))
  );

  const reasonCounts = new Map<string, number>();
  const bump = (reason: string) => {
    reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
  };

  const matchRows: ReleveCompteMatchRow[] = [];
  let invoicesMatched = 0;
  let invoicesUnmatched = 0;
  const uniqueMatchedCodes = new Set<string>();

  const pushUnmatched = (
    row: ReleveCompteParsedRow,
    reason: UnmatchedReason,
    clientCode = ""
  ) => {
    bump(reason);
    invoicesUnmatched += 1;
    matchRows.push({
      ...baseRowFields(row),
      clientCode,
      matchStatus: "unmatched",
      unmatchedReason: reason,
    });
  };

  for (const row of parsedRows) {
    if (!row.invoiceNumber.trim()) {
      pushUnmatched(row, "Missing invoice number");
      continue;
    }

    if (isInvalidInvoiceNumber(row.invoiceNumber)) {
      pushUnmatched(row, "Invalid invoice number");
      continue;
    }

    let resolvedCode = row.clientCode.trim();
    const link = links.get(toSafeDocId(row.invoiceNumber));

    if (!resolvedCode) {
      if (!link) {
        pushUnmatched(row, "Invoice not found in cc_invoiceClientLinks");
        continue;
      }
      const fromLink =
        typeof link.clientCode === "string" ? link.clientCode.trim() : "";
      if (!fromLink) {
        pushUnmatched(row, "Invoice link has empty Client Code");
        continue;
      }
      resolvedCode = fromLink;
    }

    const hasReference = refs.has(toSafeDocId(resolvedCode));
    if (!hasReference) {
      pushUnmatched(
        row,
        "Client Code not found in cc_referenceCustomers",
        resolvedCode
      );
      continue;
    }

    invoicesMatched += 1;
    uniqueMatchedCodes.add(resolvedCode);
    const ref = refs.get(toSafeDocId(resolvedCode));
    const refName =
      ref && typeof ref.customerName === "string" ? ref.customerName : "";
    matchRows.push({
      ...baseRowFields(row),
      clientCode: resolvedCode,
      customerName: row.customerName || refName,
      matchStatus: "matched",
      unmatchedReason: "",
    });
  }

  const total = invoicesMatched + invoicesUnmatched;
  const matchPercentage =
    total === 0 ? 0 : Math.round((invoicesMatched / total) * 1000) / 10;

  const topUnmatchedReasons = [...reasonCounts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const unmatchedRows = matchRows
    .filter((r) => r.matchStatus === "unmatched")
    .sort((a, b) =>
      a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
        sensitivity: "base",
        numeric: true,
      })
    );

  return {
    rows: matchRows,
    unmatchedRows,
    invoicesMatched,
    invoicesUnmatched,
    uniqueCustomers: uniqueMatchedCodes.size,
    duplicateInvoices,
    readyToImport: invoicesMatched,
    skipped,
    matchPercentage,
    topUnmatchedReasons,
  };
}
