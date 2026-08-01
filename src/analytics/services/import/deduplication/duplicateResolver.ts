/**
 * Duplicate resolver — summarise hits (Sprint A4).
 */

import type { DuplicateSummary } from "../../../models/import/ImportResult";
import type { DedupeHit } from "./detectors";

export function resolveDuplicates(input: {
  customers?: DedupeHit[];
  suppliers?: DedupeHit[];
  products?: DedupeHit[];
  invoices?: DedupeHit[];
  payments?: DedupeHit[];
  stock?: DedupeHit[];
  sales?: DedupeHit[];
}): DuplicateSummary {
  const countExisting = (hits: DedupeHit[] | undefined) =>
    (hits || []).filter((h) => h.existsInDb).length;

  const customers = countExisting(input.customers);
  const suppliers = countExisting(input.suppliers);
  const products = countExisting(input.products);
  const invoices = countExisting(input.invoices);
  const payments = countExisting(input.payments);
  const stock = countExisting(input.stock);
  const sales = countExisting(input.sales);
  return {
    customers,
    suppliers,
    products,
    invoices,
    payments,
    stock,
    sales,
    total:
      customers +
      suppliers +
      products +
      invoices +
      payments +
      stock +
      sales,
  };
}
