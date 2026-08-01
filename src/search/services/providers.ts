/**
 * Search providers (Sprint A11).
 * Each provider is isolated — modules register providers; they never call each other.
 */

import type {
  SearchProvider,
  SearchQuery,
  SearchResult,
} from "../models/SearchTypes";
import { scoreMatch } from "../utils/match";
import { getPlatformCatalog } from "./catalog";
import { SEARCH_COMMANDS } from "./commands";

function filterCatalog(
  query: SearchQuery,
  kinds?: SearchResult["kind"][]
): SearchResult[] {
  const text = query.text.trim();
  if (!text) return [];
  const limit = query.limit ?? 20;
  const catalog = getPlatformCatalog().filter((doc) => {
    if (kinds && !kinds.includes(doc.kind)) return false;
    if (query.kinds && !query.kinds.includes(doc.kind)) return false;
    return true;
  });

  const scored = catalog
    .map((doc) => {
      const score = scoreMatch(text, [
        doc.title,
        doc.subtitle,
        ...(doc.keywords ?? []),
        doc.id,
      ]);
      return { ...doc, score };
    })
    .filter((d) => (d.score ?? 0) > 0)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return scored.slice(0, limit);
}

export const invoiceSearchProvider: SearchProvider = {
  id: "provider-invoices",
  label: "Invoices & Credit Notes",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["invoice", "creditNote"]);
  },
};

export const customerSearchProvider: SearchProvider = {
  id: "provider-customers",
  label: "Customers",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["customer"]);
  },
};

export const supplierSearchProvider: SearchProvider = {
  id: "provider-suppliers",
  label: "Suppliers",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["supplier"]);
  },
};

export const driverSearchProvider: SearchProvider = {
  id: "provider-drivers",
  label: "Drivers",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["driver"]);
  },
};

export const salespersonSearchProvider: SearchProvider = {
  id: "provider-salespersons",
  label: "Salespersons",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["salesperson"]);
  },
};

export const productSearchProvider: SearchProvider = {
  id: "provider-products",
  label: "Products / Brands / Categories",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["product", "brand", "category"]);
  },
};

export const paymentSearchProvider: SearchProvider = {
  id: "provider-payments",
  label: "Payments",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["payment"]);
  },
};

export const deliverySearchProvider: SearchProvider = {
  id: "provider-deliveries",
  label: "Deliveries",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["delivery"]);
  },
};

export const returnSearchProvider: SearchProvider = {
  id: "provider-returns",
  label: "Returns",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["return"]);
  },
};

export const reportSearchProvider: SearchProvider = {
  id: "provider-reports",
  label: "Reports",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["report"]);
  },
};

export const analyticsSearchProvider: SearchProvider = {
  id: "provider-analytics",
  label: "Analytics",
  module: "platform",
  search(query) {
    return filterCatalog(query, ["analytics"]);
  },
};

export const commandSearchProvider: SearchProvider = {
  id: "provider-commands",
  label: "Commands",
  module: "platform",
  search(query) {
    const text = query.text.trim();
    if (!text) return [];
    const limit = query.limit ?? 12;
    const results: SearchResult[] = [];
    for (const cmd of SEARCH_COMMANDS) {
      const score = scoreMatch(text, [cmd.label, cmd.description, ...cmd.aliases]);
      if (score <= 0) continue;
      results.push({
        id: cmd.id,
        kind: "command",
        group: cmd.group ?? "commands",
        title: cmd.label,
        subtitle: cmd.description,
        keywords: cmd.aliases,
        href: cmd.href,
        commandId: cmd.id,
        score: score + 10, // prefer commands slightly
      });
    }
    return results.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, limit);
  },
};

export const DEFAULT_SEARCH_PROVIDERS: SearchProvider[] = [
  commandSearchProvider,
  invoiceSearchProvider,
  customerSearchProvider,
  supplierSearchProvider,
  driverSearchProvider,
  salespersonSearchProvider,
  productSearchProvider,
  paymentSearchProvider,
  deliverySearchProvider,
  returnSearchProvider,
  reportSearchProvider,
  analyticsSearchProvider,
];
