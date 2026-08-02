/**
 * Column aliases for smart mapping (Sprint A3).
 * Matching is case/accent/punctuation insensitive.
 */

import type { AnalyticsImportSourceType } from "../../models/import";

export type FieldAliasDef = {
  field: string;
  aliases: string[];
  required?: boolean;
  kind?: "text" | "date" | "number";
};

function def(
  field: string,
  aliases: string[],
  required = false,
  kind: "text" | "date" | "number" = "text"
): FieldAliasDef {
  return { field, aliases, required, kind };
}

/** Shared commercial field aliases. */
const SHARED = {
  invoiceNumber: def(
    "invoiceNumber",
    [
      "invoice",
      "invoice number",
      "invoice no",
      "invoice #",
      "no facture",
      "n facture",
      "facture",
      "fact no",
      "fact",
      "document",
      "document number",
      "doc no",
      "numero facture",
      "n° facture",
      "no. facture",
      // FirstMag Journal de Vente
      "ticket",
      "ticket number",
      "n ticket",
      "no ticket",
      "num ticket",
    ],
    false
  ),
  customerCode: def(
    "customerCode",
    [
      "customer code",
      "client code",
      "code client",
      "code",
      "account code",
      "compte",
      "customer id",
      "client id",
    ],
    false
  ),
  customerName: def(
    "customerName",
    [
      "customer",
      "client",
      "customer name",
      "client name",
      "nom client",
      "nom",
      "account",
      "compte client",
      "raison sociale",
    ],
    false
  ),
  salesperson: def(
    "salesperson",
    [
      "salesperson",
      "sales person",
      "vendeur",
      "commercial",
      "sales rep",
      "rep",
      "agent",
    ],
    false
  ),
  productCode: def(
    "productCode",
    [
      "product code",
      "item code",
      "sku",
      "article",
      "code article",
      "code_article",
      "product id",
      "ref",
      "reference",
      "référence",
    ],
    false
  ),
  productName: def(
    "productName",
    [
      "product",
      "product name",
      "item",
      "item name",
      "designation",
      "désignation",
      "description",
      "article name",
      "libelle",
      "libellé",
      "label",
      // FirstMag Journal de Vente
      "modele",
      "modèle",
      "model",
    ],
    false
  ),
  supplierName: def(
    "supplierName",
    ["supplier", "supplier name", "fournisseur", "vendor", "marque fournisseur"],
    false
  ),
  brand: def("brand", ["brand", "marque"], false),
  collection: def(
    "collection",
    ["collection", "range", "ligne", "family", "famille"],
    false
  ),
  margin: def(
    "margin",
    ["margin", "marge", "gross margin", "marge brute", "gm"],
    false,
    "number"
  ),
  quantity: def(
    "quantity",
    ["quantity", "qty", "qte", "quantite", "quantité", "units"],
    false,
    "number"
  ),
  amount: def(
    "amount",
    [
      "amount",
      "montant",
      "montant ht",
      "montant ttc",
      "total",
      "total ht",
      // FirstMag Journal de Vente
      "total vente ht",
      "total_vente_ht",
      "totalventeht",
      "tot vente ht",
      "line amount",
      "net",
      "net amount",
      "ht",
      "ttc",
      "ca",
      "ca ht",
      "valeur",
      "chiffre affaires",
    ],
    false,
    "number"
  ),
  unitPrice: def(
    "unitPrice",
    [
      "unit price",
      "price",
      "prix",
      "prix unitaire",
      "pu",
      "prix ht",
      "tarif",
      // FirstMag Journal de Vente
      "prix vente ht",
      "prix_vente_ht",
      "prixventeht",
    ],
    false,
    "number"
  ),
  date: def(
    "date",
    [
      "date",
      "invoice date",
      "transaction date",
      "sale date",
      "doc date",
      "date facture",
      "date vente",
    ],
    false,
    "date"
  ),
  dueDate: def(
    "dueDate",
    ["due date", "date echeance", "date échéance", "echeance", "échéance"],
    false,
    "date"
  ),
  warehouse: def(
    "warehouse",
    [
      "warehouse",
      "entrepot",
      "entrepôt",
      "location",
      "site",
      "depot",
      "dépôt",
    ],
    false
  ),
  category: def(
    "category",
    ["category", "categorie", "catégorie", "cat client", "canal de vente"],
    false
  ),
  creditTerms: def(
    "creditTerms",
    ["credit terms", "terms", "conditions", "payment terms"],
    false
  ),
  status: def("status", ["status", "statut", "etat", "état"], false),
  stockQty: def(
    "stockQty",
    [
      "stock",
      "qty on hand",
      "on hand",
      "available",
      "disponible",
      "stock qty",
      "quantity on hand",
      // Live Stock Goodlands export (STOCK.XLS)
      "qte sum",
      "qte_sum",
      "qte sie",
      "qte_sie",
      "qty sum",
      "qty total",
      "stock total",
      "qte",
      "quantite",
      "quantité",
      "qty",
      "quantity",
    ],
    false,
    "number"
  ),
};

export const COLUMN_ALIASES_BY_SOURCE: Record<
  AnalyticsImportSourceType,
  FieldAliasDef[]
> = {
  customerMaster: [
    { ...SHARED.customerCode, required: true },
    { ...SHARED.customerName, required: true },
    SHARED.salesperson,
    SHARED.category,
    SHARED.creditTerms,
  ],
  journalDeVente: [
    { ...SHARED.date, required: true },
    SHARED.invoiceNumber,
    SHARED.customerCode,
    SHARED.customerName,
    SHARED.productCode,
    SHARED.productName,
    SHARED.quantity,
    SHARED.unitPrice,
    SHARED.amount,
    SHARED.margin,
    SHARED.salesperson,
    SHARED.brand,
    SHARED.collection,
    SHARED.supplierName,
    SHARED.warehouse,
  ],
  releveDeCompte: [
    { ...SHARED.invoiceNumber, required: true },
    SHARED.customerCode,
    SHARED.customerName,
    SHARED.date,
    SHARED.dueDate,
    SHARED.amount,
    SHARED.status,
    SHARED.salesperson,
  ],
  liveStockGoodlands: [
    SHARED.productCode,
    SHARED.productName,
    { ...SHARED.stockQty, required: true },
    SHARED.warehouse,
    SHARED.supplierName,
    SHARED.brand,
    SHARED.collection,
    SHARED.date,
  ],
};

/** Extra required-rule: journal needs customer identity (code OR name). */
export function getRequiredFields(
  sourceType: AnalyticsImportSourceType
): string[] {
  return COLUMN_ALIASES_BY_SOURCE[sourceType]
    .filter((f) => f.required)
    .map((f) => f.field);
}

export function getSoftRequiredGroups(
  sourceType: AnalyticsImportSourceType
): string[][] {
  if (sourceType === "journalDeVente") {
    return [["customerCode", "customerName"], ["productCode", "productName"]];
  }
  if (sourceType === "releveDeCompte") {
    return [["customerCode", "customerName"]];
  }
  if (sourceType === "liveStockGoodlands") {
    return [["productCode", "productName"]];
  }
  return [];
}
