/**
 * Unique key strategy for Seaboxx Analytics (Sprint A1).
 * Strategy only — no duplicate detection or merge logic yet.
 */

import { ANALYTICS_ENTITIES } from "./constants";

export type UniqueKeyField = {
  /** Field name on the model. */
  field: string;
  /** Human-readable description. */
  description: string;
  /** Whether this field is required for identity. */
  required: boolean;
};

export type EntityUniqueKeyStrategy = {
  entity: string;
  /** Preferred primary unique identifier. */
  primary: UniqueKeyField;
  /** Optional fallback when primary is absent (e.g. product). */
  fallback?: UniqueKeyField;
  notes: string;
};

/**
 * Central registry of unique identifiers.
 * Future import engines must use this strategy — not ad-hoc keys.
 */
export const UNIQUE_KEY_STRATEGY: Record<string, EntityUniqueKeyStrategy> = {
  customer: {
    entity: ANALYTICS_ENTITIES.customer,
    primary: {
      field: "customerCode",
      description: "Customer Code",
      required: true,
    },
    notes:
      "Customer Code is the only trusted customer identity. Do not key on name alone.",
  },
  invoice: {
    entity: ANALYTICS_ENTITIES.invoice,
    primary: {
      field: "invoiceNumber",
      description: "Invoice Number",
      required: true,
    },
    notes: "Invoice Number is globally unique within Analytics financial data.",
  },
  product: {
    entity: ANALYTICS_ENTITIES.product,
    primary: {
      field: "productCode",
      description: "Product Code (when available)",
      required: false,
    },
    fallback: {
      field: "uniqueProductKey",
      description: "Configurable unique product key",
      required: true,
    },
    notes:
      "Prefer Product Code. If unavailable, use a configurable unique product key defined at import time.",
  },
  supplier: {
    entity: ANALYTICS_ENTITIES.supplier,
    primary: {
      field: "supplierName",
      description: "Supplier Name",
      required: true,
    },
    notes: "Supplier identity is by Supplier Name in the foundation strategy.",
  },
  collection: {
    entity: ANALYTICS_ENTITIES.collection,
    primary: {
      field: "collectionName",
      description: "Collection Name",
      required: true,
    },
    notes: "Collection identity is by Collection Name.",
  },
} as const;
