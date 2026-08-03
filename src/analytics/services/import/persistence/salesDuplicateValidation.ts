/**
 * Post-import sales duplicate validation.
 * Groups ax_salesTransactions by stable business key (no rowIndex).
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../../../firebase/firebaseConfig";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { buildSalesBusinessKey } from "../../../utils/salesBusinessKey";
import { importLog } from "./importLogger";

export type SalesDuplicateValidation = {
  hasDuplicates: boolean;
  duplicateCount: number;
  duplicateGroupCount: number;
  sampleInvoiceNumbers: string[];
  sampleProductNames: string[];
  errorMessage: string | null;
};

/**
 * Scan ax_salesTransactions for duplicate business keys.
 * Business key: invoiceNumber + date + (productCode||productName) + amount + quantity.
 */
export async function validateSalesDuplicatesAfterImport(): Promise<SalesDuplicateValidation> {
  const snap = await getDocs(
    collection(db, ANALYTICS_COLLECTIONS.salesTransactions)
  );
  const groups = new Map<
    string,
    { invoiceNumber: string; productName: string; count: number }
  >();

  snap.forEach((d) => {
    const data = d.data() as Record<string, unknown>;
    const invoiceNumber = String(data.invoiceNumber ?? "");
    const productCode = String(data.productCode ?? "");
    const productName = String(data.productName ?? "");
    const key =
      typeof data._businessKey === "string" && data._businessKey
        ? data._businessKey
        : buildSalesBusinessKey({
            invoiceNumber,
            date: data.date,
            productCode,
            productName,
            amount: data.amount,
            quantity: data.quantity,
          });
    const prev = groups.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      groups.set(key, {
        invoiceNumber: invoiceNumber.trim(),
        productName: (productName || productCode).trim(),
        count: 1,
      });
    }
  });

  const dupGroups = [...groups.values()].filter((g) => g.count > 1);
  const duplicateGroupCount = dupGroups.length;
  const duplicateCount = dupGroups.reduce((s, g) => s + g.count, 0);
  const sampleInvoiceNumbers = [
    ...new Set(dupGroups.map((g) => g.invoiceNumber).filter(Boolean)),
  ].slice(0, 8);
  const sampleProductNames = [
    ...new Set(dupGroups.map((g) => g.productName).filter(Boolean)),
  ].slice(0, 8);

  if (duplicateGroupCount === 0) {
    return {
      hasDuplicates: false,
      duplicateCount: 0,
      duplicateGroupCount: 0,
      sampleInvoiceNumbers: [],
      sampleProductNames: [],
      errorMessage: null,
    };
  }

  const errorMessage = [
    `ERROR: Duplicate business rows detected after import (${duplicateCount} docs in ${duplicateGroupCount} groups).`,
    sampleInvoiceNumbers.length
      ? `Sample invoices: ${sampleInvoiceNumbers.join(", ")}.`
      : null,
    sampleProductNames.length
      ? `Sample products: ${sampleProductNames.join(", ")}.`
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  importLog("error", errorMessage, {
    duplicateCount,
    duplicateGroupCount,
    sampleInvoiceNumbers,
    sampleProductNames,
  });

  return {
    hasDuplicates: true,
    duplicateCount,
    duplicateGroupCount,
    sampleInvoiceNumbers,
    sampleProductNames,
    errorMessage,
  };
}
