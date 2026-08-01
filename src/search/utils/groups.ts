import type { SearchResultGroupId } from "../models/SearchTypes";

export const SEARCH_GROUP_LABELS: Record<SearchResultGroupId, string> = {
  invoices: "Invoices",
  customers: "Customers",
  payments: "Payments",
  products: "Products",
  reports: "Reports",
  analytics: "Analytics",
  drivers: "Drivers",
  sales: "Sales",
  deliveries: "Deliveries",
  returns: "Returns",
  commands: "Commands",
  other: "Other",
};

export const SEARCH_GROUP_ORDER: SearchResultGroupId[] = [
  "commands",
  "invoices",
  "customers",
  "payments",
  "products",
  "reports",
  "analytics",
  "drivers",
  "sales",
  "deliveries",
  "returns",
  "other",
];

export function groupLabel(id: SearchResultGroupId): string {
  return SEARCH_GROUP_LABELS[id] ?? id;
}
