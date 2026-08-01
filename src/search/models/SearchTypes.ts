/**
 * Universal Search models (Sprint A11).
 */

export type SearchResultKind =
  | "invoice"
  | "creditNote"
  | "customer"
  | "supplier"
  | "driver"
  | "salesperson"
  | "product"
  | "brand"
  | "category"
  | "payment"
  | "delivery"
  | "return"
  | "report"
  | "analytics"
  | "command"
  | "page";

export type SearchResultGroupId =
  | "invoices"
  | "customers"
  | "payments"
  | "products"
  | "reports"
  | "analytics"
  | "drivers"
  | "sales"
  | "deliveries"
  | "returns"
  | "commands"
  | "other";

export type SearchResult = {
  id: string;
  kind: SearchResultKind;
  group: SearchResultGroupId;
  title: string;
  subtitle?: string;
  keywords?: string[];
  href?: string;
  /** Optional command id when kind is command. */
  commandId?: string;
  score?: number;
  meta?: Record<string, string | number | boolean | null>;
};

export type SearchQuery = {
  text: string;
  limit?: number;
  kinds?: SearchResultKind[];
};

export type SearchProviderContext = {
  now?: Date;
};

export type SearchProvider = {
  id: string;
  label: string;
  /** Module owner label (e.g. analytics, platform) — not a cross-module call. */
  module: string;
  search(
    query: SearchQuery,
    ctx?: SearchProviderContext
  ): SearchResult[] | Promise<SearchResult[]>;
};

export type SearchGroup = {
  id: SearchResultGroupId;
  label: string;
  results: SearchResult[];
};

export type UnifiedSearchResponse = {
  query: string;
  groups: SearchGroup[];
  flat: SearchResult[];
  tookMs: number;
  providerCount: number;
};

export type SavedSearch = {
  id: string;
  text: string;
  pinned?: boolean;
  favourite?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SearchHistoryEntry = {
  id: string;
  text: string;
  ranAt: string;
  resultCount?: number;
};

export type SearchCommand = {
  id: string;
  label: string;
  aliases: string[];
  href: string;
  description?: string;
  group?: SearchResultGroupId;
};

/** Future AI search adapter — plug into SearchService without UI changes. */
export type AiSearchAdapter = {
  enhance?(
    query: SearchQuery,
    base: UnifiedSearchResponse
  ): Promise<UnifiedSearchResponse> | UnifiedSearchResponse;
};
