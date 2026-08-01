/**
 * Filter engine (Sprint A5).
 */

import type { AnalyticsFactRow, AnalyticsFilter } from "./queryTypes";
import {
  inList,
  matchesSearch,
  resolveDateBounds,
} from "./queryHelpers";

export function applyFilters(
  rows: AnalyticsFactRow[],
  filters: AnalyticsFilter | undefined
): AnalyticsFactRow[] {
  if (!filters) return rows;
  const { from, to } = resolveDateBounds(filters);

  const out: AnalyticsFactRow[] = [];
  for (const row of rows) {
    if (from && (!row.date || row.date < from)) continue;
    if (to && (!row.date || row.date > to)) continue;

    if (!inList(row.supplierName, filters.suppliers)) continue;
    if (!inList(row.brand, filters.brands)) continue;
    if (!inList(row.collection, filters.collections)) continue;
    if (!inList(row.customerName, filters.customers)) continue;
    if (!inList(row.customerCode, filters.customerCodes)) continue;
    if (!inList(row.customerType, filters.customerTypes)) continue;
    if (!inList(row.customerCategory, filters.customerCategories)) continue;
    if (!inList(row.salesperson, filters.salespersons)) continue;
    if (!inList(row.productName, filters.products)) continue;
    if (!inList(row.productCode, filters.productCodes)) continue;
    if (!inList(row.productGroup, filters.productGroups)) continue;
    if (!inList(row.country, filters.countries)) continue;
    if (!inList(row.warehouse, filters.warehouses)) continue;
    if (!inList(row.invoiceNumber, filters.invoices)) continue;

    if (filters.stockOnly && row.source !== "stock") continue;

    if (
      !matchesSearch(
        [
          row.invoiceNumber,
          row.customerCode,
          row.customerName,
          row.productCode,
          row.productName,
          row.supplierName,
          row.brand,
          row.collection,
          row.salesperson,
        ],
        filters.searchText
      )
    ) {
      continue;
    }

    out.push(row);
  }
  return out;
}
