/**
 * Comparison Studio entity / attribute filters (Sprint A7).
 */

export type ComparisonSearchDomain =
  | "customers"
  | "products"
  | "suppliers"
  | "brands"
  | "collections"
  | "salespersons";

export type ComparisonFilter = {
  customers?: string[];
  customerCodes?: string[];
  products?: string[];
  productCodes?: string[];
  suppliers?: string[];
  brands?: string[];
  collections?: string[];
  salespersons?: string[];
  warehouses?: string[];
  customerCategories?: string[];
  productGroups?: string[];
  searchText?: string | null;
  searchDomain?: ComparisonSearchDomain | null;
};
