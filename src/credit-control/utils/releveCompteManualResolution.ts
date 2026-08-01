/**
 * Apply in-memory manual / pending resolutions to a Relevé match preview.
 * Does NOT change automatic matching.
 */

import type {
  ReleveCompteImportPreview,
  ReleveCompteMatchRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";

/** Stable in-session key for one preview row. */
export function resolutionKey(row: {
  rowNumber: number;
  invoiceNumber: string;
}): string {
  return `${row.rowNumber}::${row.invoiceNumber}`;
}

export type ReleveSessionPreviewStats = {
  automaticMatches: number;
  resolvedManually: number;
  pendingCustomers: number;
  remainingUnmatched: number;
  readyToImport: number;
  uniqueCustomers: number;
  matchPercentage: number;
  matchRows: ReleveCompteMatchRow[];
  unmatchedRows: ReleveCompteMatchRow[];
  resolvedRows: ReleveCompteMatchRow[];
  pendingRows: ReleveCompteMatchRow[];
};

/**
 * Overlay session resolutions onto the automatic match preview.
 * Automatic matches are left untouched.
 */
export function applyManualResolutions(
  preview: ReleveCompteImportPreview,
  resolutions: ReadonlyMap<string, ReleveManualResolution>
): ReleveSessionPreviewStats {
  const matchRows: ReleveCompteMatchRow[] = preview.matchRows.map((row) => {
    if (row.matchStatus !== "unmatched") return row;
    const res = resolutions.get(resolutionKey(row));
    if (!res) return row;
    if (res.kind === "existing_customer") {
      return {
        ...row,
        clientCode: res.clientCode,
        matchStatus: "resolved_manually" as const,
        unmatchedReason: "",
      };
    }
    return {
      ...row,
      clientCode: "",
      matchStatus: "pending_customer" as const,
      unmatchedReason: "",
    };
  });

  let automaticMatches = 0;
  let resolvedManually = 0;
  let pendingCustomers = 0;
  let remainingUnmatched = 0;
  const uniqueCodes = new Set<string>();

  for (const row of matchRows) {
    if (row.matchStatus === "matched") {
      automaticMatches += 1;
      if (row.clientCode) uniqueCodes.add(row.clientCode);
    } else if (row.matchStatus === "resolved_manually") {
      resolvedManually += 1;
      if (row.clientCode) uniqueCodes.add(row.clientCode);
    } else if (row.matchStatus === "pending_customer") {
      pendingCustomers += 1;
    } else {
      remainingUnmatched += 1;
    }
  }

  const readyToImport =
    automaticMatches + resolvedManually + pendingCustomers;
  const total =
    automaticMatches +
    resolvedManually +
    pendingCustomers +
    remainingUnmatched;
  const matchPercentage =
    total === 0 ? 0 : Math.round((readyToImport / total) * 1000) / 10;

  const sortByInvoice = (a: ReleveCompteMatchRow, b: ReleveCompteMatchRow) =>
    a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
      sensitivity: "base",
      numeric: true,
    });

  return {
    automaticMatches,
    resolvedManually,
    pendingCustomers,
    remainingUnmatched,
    readyToImport,
    uniqueCustomers: uniqueCodes.size,
    matchPercentage,
    matchRows,
    unmatchedRows: matchRows
      .filter((r) => r.matchStatus === "unmatched")
      .sort(sortByInvoice),
    resolvedRows: matchRows
      .filter((r) => r.matchStatus === "resolved_manually")
      .sort(sortByInvoice),
    pendingRows: matchRows
      .filter((r) => r.matchStatus === "pending_customer")
      .sort(sortByInvoice),
  };
}
