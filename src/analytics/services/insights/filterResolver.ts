/**
 * Resolve Analytics-compatible filters from question + entities (Sprint A9).
 */

import type { ExtractedEntity } from "../../models/insights/ExtractedEntity";
import type { ResolvedFilter } from "../../models/insights/ResolvedFilter";
import { resolveDateFromQuestion } from "./dateResolver";

function parseAmount(question: string): { min?: number; max?: number } {
  const q = question.replace(/,/g, "").toLowerCase();
  const above =
    q.match(/(?:above|over|greater than|>\s*)\s*(?:rs\.?\s*)?(\d+(?:\.\d+)?)/i) ||
    q.match(/(?:rs\.?\s*)(\d+(?:\.\d+)?)\s*\+/i);
  const below =
    q.match(/(?:below|under|less than|<\s*)\s*(?:rs\.?\s*)?(\d+(?:\.\d+)?)/i);

  const out: { min?: number; max?: number } = {};
  if (above) out.min = Number(above[1]);
  if (below) out.max = Number(below[1]);
  return out;
}

function invoiceRefs(question: string): {
  invoiceNumber?: string;
  invoicePrefix?: string;
} {
  const inv = question.match(/\b([VR]\d{4,})\b/i);
  if (inv) return { invoiceNumber: inv[1].toUpperCase() };
  const prefix = question.match(/\binvoice\s+prefix\s+([A-Za-z0-9]+)/i);
  if (prefix) return { invoicePrefix: prefix[1] };
  return {};
}

export function resolveFilters(
  question: string,
  entities: ExtractedEntity[]
): ResolvedFilter {
  const date = resolveDateFromQuestion(question);
  const amounts = parseAmount(question);
  const inv = invoiceRefs(question);

  const filters: ResolvedFilter = {
    date,
    customers: [],
    suppliers: [],
    brands: [],
    categories: [],
    salespersons: [],
    warehouses: [],
    products: [],
    countries: [],
    regions: [],
    minAmount: amounts.min ?? null,
    maxAmount: amounts.max ?? null,
    invoiceNumber: inv.invoiceNumber ?? null,
    invoicePrefix: inv.invoicePrefix ?? null,
    searchText: null,
  };

  const q = question.toLowerCase();
  filters.focusCreditNotes = /\bcredit\s*notes?\b/.test(q);
  filters.focusInvoices = /\binvoices?\b/.test(q) && !filters.focusCreditNotes;
  filters.focusPayments = /\bpayments?\b/.test(q);
  filters.focusStock = /\bstock\b|\binventory\b/.test(q);

  for (const e of entities) {
    if (e.confidence < 0.5) continue;
    switch (e.kind) {
      case "customer":
        if (e.value && !/^(customer|clients?|customers)$/i.test(e.value)) {
          filters.customers!.push(e.value);
        }
        break;
      case "supplier":
        if (e.value && !/^suppliers?$/i.test(e.value)) {
          filters.suppliers!.push(e.value);
        }
        break;
      case "product":
        if (e.value && !/^products?$/i.test(e.value)) {
          filters.products!.push(e.value);
        }
        break;
      case "brand":
        if (e.value && !/^brands?$/i.test(e.value)) {
          filters.brands!.push(e.value);
          // Also searchText so engine can match product/brand loosely
          filters.searchText = [filters.searchText, e.value].filter(Boolean).join(" ");
        }
        break;
      case "category":
        if (e.value && !/^categor(?:y|ies)$/i.test(e.value)) {
          filters.categories!.push(e.value);
          filters.searchText = [filters.searchText, e.value].filter(Boolean).join(" ");
        }
        break;
      case "salesperson":
        if (e.value && !/sales/i.test(e.value)) {
          filters.salespersons!.push(e.value);
        }
        break;
      case "warehouse":
        if (e.value && !/^warehouses?$/i.test(e.value)) {
          filters.warehouses!.push(e.value);
        } else if (/goodlands/i.test(question)) {
          filters.warehouses!.push("GOODLANDS");
        }
        break;
      case "country":
        if (e.value && !/^countr/i.test(e.value)) {
          filters.countries!.push(e.value);
        }
        break;
      case "region":
        if (e.value && !/^regions?$/i.test(e.value)) {
          filters.regions!.push(e.value);
        }
        break;
      default:
        break;
    }
  }

  if (inv.invoiceNumber) {
    filters.searchText = [filters.searchText, inv.invoiceNumber]
      .filter(Boolean)
      .join(" ");
  } else if (inv.invoicePrefix) {
    filters.searchText = [filters.searchText, inv.invoicePrefix]
      .filter(Boolean)
      .join(" ");
  }

  return filters;
}
