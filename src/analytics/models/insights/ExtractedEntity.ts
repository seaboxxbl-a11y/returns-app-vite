export type BusinessEntityKind =
  | "customer"
  | "supplier"
  | "product"
  | "brand"
  | "category"
  | "salesperson"
  | "warehouse"
  | "country"
  | "region"
  | "invoice"
  | "creditNote"
  | "payment"
  | "stock";

export type ExtractedEntity = {
  kind: BusinessEntityKind;
  value: string;
  raw: string;
  confidence: number;
};
