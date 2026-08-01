/**
 * Insights → AnalyticsQuery translator (Sprint A9).
 * Mapping only — no metric calculations. V/R stays in Query Engine.
 */

import type { BusinessIntent } from "../../models/insights/BusinessIntent";
import type { ExtractedEntity } from "../../models/insights/ExtractedEntity";
import type { ResolvedFilter } from "../../models/insights/ResolvedFilter";
import type {
  AnalyticsComparisonMode,
  AnalyticsFilter,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsQuery,
} from "../query/queryTypes";

function toEngineFilter(filters: ResolvedFilter): AnalyticsFilter {
  const searchParts = [
    filters.searchText,
    filters.invoicePrefix,
    filters.invoiceNumber,
  ].filter(Boolean);

  return {
    dateFrom: filters.date?.dateFrom ?? null,
    dateTo: filters.date?.dateTo ?? null,
    datePreset: "custom",
    customers: filters.customers?.length ? filters.customers : undefined,
    suppliers: filters.suppliers?.length ? filters.suppliers : undefined,
    brands: filters.brands?.length ? filters.brands : undefined,
    customerCategories: filters.categories?.length ? filters.categories : undefined,
    salespersons: filters.salespersons?.length ? filters.salespersons : undefined,
    warehouses: filters.warehouses?.length ? filters.warehouses : undefined,
    products: filters.products?.length ? filters.products : undefined,
    countries: filters.countries?.length
      ? filters.countries
      : filters.regions?.length
        ? filters.regions
        : undefined,
    invoices: filters.invoiceNumber ? [filters.invoiceNumber] : undefined,
    searchText: searchParts.length ? searchParts.join(" ") : null,
    stockOnly: filters.focusStock ? true : undefined,
  };
}

function pickGroup(
  intent: BusinessIntent,
  entities: ExtractedEntity[],
  question: string
): AnalyticsGroupId[] {
  const q = question.toLowerCase();

  if (intent.kind === "bestMonth" || intent.kind === "worstMonth" || intent.kind === "trend") {
    return ["month"];
  }
  if (intent.kind === "comparison" || intent.kind === "growth") {
    return ["month"];
  }
  if (/\bby\s+warehouse\b/.test(q) || (/\bwarehouse\b/.test(q) && /\brevenue\b|\bmargin\b/.test(q))) {
    if (entities.some((e) => e.kind === "warehouse") || /\bwarehouse\b/.test(q)) {
      return ["warehouse"];
    }
  }
  if (/\bby\s+supplier\b|\bmargin by supplier\b/.test(q)) return ["supplier"];
  if (/\bby\s+customer\b/.test(q)) return ["customer"];
  if (/\bby\s+brand\b|\bbrands?\b/.test(q) && /\btop\b|\bwhisky\b|\bchampagne\b/.test(q)) {
    return ["brand"];
  }
  if (/\bsalesperson/.test(q) || /\bsales\s*rep/.test(q)) return ["salesperson"];
  if (/\bsupplier/.test(q)) return ["supplier"];
  if (/\bproduct/.test(q)) return ["product"];
  if (/\bcustomer|\bclient/.test(q)) return ["customer"];
  if (/\bbrand/.test(q)) return ["brand"];
  if (/\bcategor/.test(q)) return ["category"];
  if (/\bwarehouse/.test(q)) return ["warehouse"];
  if (/\bcountry|\bregion/.test(q)) return ["country"];

  const entityGroup: Partial<Record<ExtractedEntity["kind"], AnalyticsGroupId>> = {
    customer: "customer",
    supplier: "supplier",
    product: "product",
    brand: "brand",
    category: "category",
    salesperson: "salesperson",
    warehouse: "warehouse",
    country: "country",
    region: "country",
  };

  for (const e of entities) {
    const g = entityGroup[e.kind];
    if (g && /^(customer|supplier|product|brand|category|salesperson|warehouse|country|region)$/.test(e.kind)) {
      // Prefer grouping dimension mentioned as a type word
      if (/^(customers?|suppliers?|products?|brands?|categor|salesperson|warehouse|countr|region)/i.test(e.raw)) {
        return [g];
      }
    }
  }

  if (intent.kind === "top" || intent.kind === "bottom" || intent.kind === "ranking") {
    return ["customer"];
  }

  return ["month"];
}

function pickMetrics(
  intent: BusinessIntent,
  filters: ResolvedFilter,
  question: string
): AnalyticsMetricId[] {
  const q = question.toLowerCase();
  const metrics = new Set<AnalyticsMetricId>();

  if (/\bmargin\s*%/.test(q) || intent.kind === "margin") {
    metrics.add("margin");
    metrics.add("marginPercent");
    metrics.add("netRevenue");
  }
  if (/\bgross\b/.test(q)) metrics.add("grossRevenue");
  if (/\bnet\b/.test(q) || /\brevenue\b|\bsales\b/.test(q)) metrics.add("netRevenue");
  if (/\bbottles?\b/.test(q)) metrics.add("bottles");
  if (/\bcases?\b/.test(q)) metrics.add("cases");
  if (/\blitres?\b|\bliters?\b/.test(q)) metrics.add("quantity");
  if (/\binvoices?\b/.test(q) || intent.kind === "largestInvoice") metrics.add("invoices");
  if (/\bcredit\b/.test(q) || intent.kind === "largestCreditNote") metrics.add("creditNotes");
  if (/\bcustomers?\b|\bclients?\b/.test(q)) metrics.add("clients");
  if (/\baverage invoice\b|\bavg invoice\b/.test(q) || intent.kind === "average") {
    metrics.add("averageTicket");
  }
  if (/\baverage margin\b/.test(q)) metrics.add("margin");
  if (/\bstock\b|\binventory\b/.test(q) || filters.focusStock) {
    metrics.add("stock");
    metrics.add("inventoryValue");
  }
  if (/\bpayments?\b/.test(q) || filters.focusPayments) metrics.add("payments");
  if (/\boutstanding\b/.test(q)) metrics.add("outstanding");
  if (/\bquantity\b/.test(q)) metrics.add("quantity");

  if (intent.kind === "margin" || /\bmargin\b/.test(q)) {
    metrics.add("margin");
    metrics.add("marginPercent");
  }

  if (metrics.size === 0) {
    metrics.add("netRevenue");
    metrics.add("margin");
    metrics.add("invoices");
  }

  // Always include net revenue for ranking contexts
  if (intent.kind === "top" || intent.kind === "bottom" || intent.kind === "ranking") {
    metrics.add("netRevenue");
  }

  return Array.from(metrics);
}

function comparisonMode(intent: BusinessIntent): AnalyticsComparisonMode {
  if (intent.kind === "comparison" || intent.kind === "growth") {
    if (intent.compareYears) return "yearVsYear";
    return "previousPeriod";
  }
  return "none";
}

function comparisonFilters(
  intent: BusinessIntent,
  base: AnalyticsFilter
): AnalyticsFilter | undefined {
  if (intent.kind !== "comparison" || !intent.compareYears) return undefined;
  const [a, b] = intent.compareYears;
  // Primary filter = later year; comparison = earlier year
  const later = Math.max(a, b);
  const earlier = Math.min(a, b);
  return {
    ...base,
    dateFrom: `${earlier}-01-01`,
    dateTo: `${earlier}-12-31`,
    datePreset: "custom",
  };
}

function adjustPrimaryDatesForCompare(
  intent: BusinessIntent,
  base: AnalyticsFilter
): AnalyticsFilter {
  if (intent.kind !== "comparison" || !intent.compareYears) return base;
  const later = Math.max(intent.compareYears[0], intent.compareYears[1]);
  return {
    ...base,
    dateFrom: `${later}-01-01`,
    dateTo: `${later}-12-31`,
    datePreset: "custom",
  };
}

export function translateToAnalyticsQuery(input: {
  question: string;
  intent: BusinessIntent;
  entities: ExtractedEntity[];
  filters: ResolvedFilter;
}): AnalyticsQuery {
  const baseFilters = toEngineFilter(input.filters);
  const filters = adjustPrimaryDatesForCompare(input.intent, baseFilters);
  const groupBy = pickGroup(input.intent, input.entities, input.question);
  const metrics = pickMetrics(input.intent, input.filters, input.question);
  const limit =
    input.intent.limit ??
    (input.intent.kind === "trend" || input.intent.kind === "bestMonth" ? 24 : 20);

  const cmpFilters = comparisonFilters(input.intent, baseFilters);

  return {
    metrics,
    groupBy,
    filters,
    comparison: comparisonMode(input.intent),
    comparisonFilters: cmpFilters,
    limit,
  };
}
