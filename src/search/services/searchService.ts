/**
 * Universal Search Service (Sprint A11).
 *
 * SearchBar → SearchService → Providers → Unified Results
 *
 * Future AI: setAiSearchAdapter(adapter) without changing UI.
 */

import type {
  AiSearchAdapter,
  SearchProvider,
  SearchQuery,
  SearchResult,
  SearchResultGroupId,
  UnifiedSearchResponse,
} from "../models/SearchTypes";
import { groupLabel, SEARCH_GROUP_ORDER } from "../utils/groups";
import { pushSearchHistory } from "./historyService";
import { DEFAULT_SEARCH_PROVIDERS } from "./providers";

const providers = new Map<string, SearchProvider>();
let aiAdapter: AiSearchAdapter | null = null;

for (const p of DEFAULT_SEARCH_PROVIDERS) {
  providers.set(p.id, p);
}

export function registerSearchProvider(provider: SearchProvider): void {
  providers.set(provider.id, provider);
}

export function unregisterSearchProvider(id: string): void {
  providers.delete(id);
}

export function listSearchProviders(): SearchProvider[] {
  return Array.from(providers.values());
}

/** Future AI integration plugs here — UI and providers stay unchanged. */
export function setAiSearchAdapter(adapter: AiSearchAdapter | null): void {
  aiAdapter = adapter;
}

export function getAiSearchAdapter(): AiSearchAdapter | null {
  return aiAdapter;
}

function groupResults(flat: SearchResult[]): UnifiedSearchResponse["groups"] {
  const map = new Map<SearchResultGroupId, SearchResult[]>();
  for (const r of flat) {
    const list = map.get(r.group) ?? [];
    list.push(r);
    map.set(r.group, list);
  }
  return SEARCH_GROUP_ORDER.filter((id) => map.has(id)).map((id) => ({
    id,
    label: groupLabel(id),
    results: (map.get(id) ?? []).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
  }));
}

export type RunSearchOptions = {
  recordHistory?: boolean;
};

export async function runUniversalSearch(
  query: SearchQuery,
  options: RunSearchOptions = {}
): Promise<UnifiedSearchResponse> {
  const started = performance.now();
  const text = query.text.trim();
  const all: SearchResult[] = [];
  const seen = new Set<string>();

  if (text) {
    const active = Array.from(providers.values());
    const chunks = await Promise.all(
      active.map(async (p) => {
        try {
          return await p.search(query);
        } catch {
          return [] as SearchResult[];
        }
      })
    );
    for (const chunk of chunks) {
      for (const item of chunk) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        all.push(item);
      }
    }
  }

  all.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const limit = query.limit ?? 50;
  const flat = all.slice(0, limit);

  let response: UnifiedSearchResponse = {
    query: text,
    groups: groupResults(flat),
    flat,
    tookMs: Math.round(performance.now() - started),
    providerCount: providers.size,
  };

  if (aiAdapter?.enhance) {
    response = await aiAdapter.enhance(query, response);
  }

  if (options.recordHistory !== false && text) {
    pushSearchHistory(text, response.flat.length);
  }

  return response;
}

/** Alias matching sprint naming. */
export const SearchService = {
  search: runUniversalSearch,
  registerProvider: registerSearchProvider,
  unregisterProvider: unregisterSearchProvider,
  listProviders: listSearchProviders,
  setAiAdapter: setAiSearchAdapter,
};
