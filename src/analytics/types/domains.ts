/**
 * Analytics domain type aliases (Sprint A1).
 */

export type AnalyticsDomainId =
  | "customerMaster"
  | "journalDeVente"
  | "releveDeCompte"
  | "liveStockGoodlands";

export type AnalyticsDomainMeta = {
  id: AnalyticsDomainId;
  name: string;
  purpose: string;
};
