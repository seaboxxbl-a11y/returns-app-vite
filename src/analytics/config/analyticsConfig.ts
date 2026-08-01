/**
 * Seaboxx Analytics master configuration (Sprint A1).
 * Describes domains, entities, keys, relationships, and import types.
 * Configuration only — no I/O.
 */

import {
  ANALYTICS_DASHBOARD_IDS,
  ANALYTICS_ENTITIES,
  ANALYTICS_IMPORT_NAMES,
} from "./constants";
import {
  ANALYTICS_IMPORT_MODES,
  IMPORT_MODE_DEFINITIONS,
} from "./importModes";
import { UNIQUE_KEY_STRATEGY } from "./uniqueKeys";

/** The four Analytics data domains. */
export const ANALYTICS_DATA_DOMAINS = {
  customerMaster: {
    id: "customerMaster",
    name: "Customer Master",
    purpose: "Single source of truth for customer information.",
    importName: ANALYTICS_IMPORT_NAMES.customerMaster,
    primaryEntities: [ANALYTICS_ENTITIES.customer, ANALYTICS_ENTITIES.salesperson],
  },
  journalDeVente: {
    id: "journalDeVente",
    name: "Journal de Vente",
    purpose: "Sales transactions — historical and incremental.",
    importName: ANALYTICS_IMPORT_NAMES.journalDeVente,
    primaryEntities: [
      ANALYTICS_ENTITIES.salesTransaction,
      ANALYTICS_ENTITIES.product,
      ANALYTICS_ENTITIES.brand,
      ANALYTICS_ENTITIES.collection,
    ],
  },
  releveDeCompte: {
    id: "releveDeCompte",
    name: "Relevé de Compte",
    purpose:
      "Financial information — outstanding, payments, credit notes, balances.",
    importName: ANALYTICS_IMPORT_NAMES.releveDeCompte,
    primaryEntities: [
      ANALYTICS_ENTITIES.invoice,
      ANALYTICS_ENTITIES.payment,
    ],
  },
  liveStockGoodlands: {
    id: "liveStockGoodlands",
    name: "Live Stock Goodlands",
    purpose:
      "Warehouse availability — Goodlands, MFD, and future warehouses.",
    importName: ANALYTICS_IMPORT_NAMES.liveStockGoodlands,
    primaryEntities: [
      ANALYTICS_ENTITIES.stockSnapshot,
      ANALYTICS_ENTITIES.warehouse,
      ANALYTICS_ENTITIES.product,
    ],
  },
} as const;

export type AnalyticsDataDomainId = keyof typeof ANALYTICS_DATA_DOMAINS;

/** Declared relationships between entities (logical only). */
export const ANALYTICS_RELATIONSHIPS = [
  {
    from: ANALYTICS_ENTITIES.salesTransaction,
    to: ANALYTICS_ENTITIES.customer,
    via: "customerCode",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.salesTransaction,
    to: ANALYTICS_ENTITIES.product,
    via: "productCode | uniqueProductKey",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.salesTransaction,
    to: ANALYTICS_ENTITIES.salesperson,
    via: "salespersonCode | salespersonName",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.invoice,
    to: ANALYTICS_ENTITIES.customer,
    via: "customerCode",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.payment,
    to: ANALYTICS_ENTITIES.invoice,
    via: "invoiceNumber",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.payment,
    to: ANALYTICS_ENTITIES.customer,
    via: "customerCode",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.stockSnapshot,
    to: ANALYTICS_ENTITIES.product,
    via: "productCode | uniqueProductKey",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.stockSnapshot,
    to: ANALYTICS_ENTITIES.warehouse,
    via: "warehouseCode",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.product,
    to: ANALYTICS_ENTITIES.brand,
    via: "brandName",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.product,
    to: ANALYTICS_ENTITIES.collection,
    via: "collectionName",
    cardinality: "many-to-one",
  },
  {
    from: ANALYTICS_ENTITIES.product,
    to: ANALYTICS_ENTITIES.supplier,
    via: "supplierName",
    cardinality: "many-to-one",
  },
] as const;

/** Aggregate config object for consumers. */
export const ANALYTICS_CONFIG = {
  moduleName: "Seaboxx Analytics",
  version: "A1",
  domains: ANALYTICS_DATA_DOMAINS,
  entities: ANALYTICS_ENTITIES,
  primaryKeys: UNIQUE_KEY_STRATEGY,
  relationships: ANALYTICS_RELATIONSHIPS,
  importTypes: ANALYTICS_IMPORT_NAMES,
  importModes: ANALYTICS_IMPORT_MODES,
  importModeDefinitions: IMPORT_MODE_DEFINITIONS,
  dashboardIds: ANALYTICS_DASHBOARD_IDS,
} as const;

export type AnalyticsConfig = typeof ANALYTICS_CONFIG;
