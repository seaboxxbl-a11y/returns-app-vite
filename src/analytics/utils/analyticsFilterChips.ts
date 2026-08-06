/**
 * Active filter chip descriptors — display only, no filter logic changes.
 */

import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";

export type FilterChip = {
  id: string;
  label: string;
  remove: (filters: ExecutiveDashboardFilters) => ExecutiveDashboardFilters;
};

export function buildFilterChips(
  filters: ExecutiveDashboardFilters
): FilterChip[] {
  const chips: FilterChip[] = [];

  if (filters.preset && filters.preset !== "all") {
    chips.push({
      id: "preset",
      label: `Period: ${filters.preset}`,
      remove: (f) => ({ ...f, preset: "all" }),
    });
  }

  if (filters.comparisonMode && filters.comparisonMode !== "none") {
    chips.push({
      id: "comparison",
      label: `Compare: ${filters.comparisonMode}`,
      remove: (f) => ({ ...f, comparisonMode: "none" }),
    });
  }

  const listFields: {
    key: keyof ExecutiveDashboardFilters;
    prefix: string;
  }[] = [
    { key: "customers", prefix: "Customer" },
    { key: "suppliers", prefix: "Supplier" },
    { key: "products", prefix: "Product" },
    { key: "collections", prefix: "Collection" },
    { key: "customerTypes", prefix: "Type" },
    { key: "salesChannels", prefix: "Channel" },
    { key: "productGroups", prefix: "Rayon" },
    { key: "brands", prefix: "Brand" },
  ];

  for (const { key, prefix } of listFields) {
    const values = filters[key] as string[] | undefined;
    if (!values?.length) continue;
    for (const v of values) {
      chips.push({
        id: `${String(key)}-${v}`,
        label: `${prefix}: ${v}`,
        remove: (f) => {
          const cur = (f[key] as string[] | undefined) ?? [];
          return { ...f, [key]: cur.filter((x) => x !== v) };
        },
      });
    }
  }

  if (filters.searchText?.trim()) {
    chips.push({
      id: "search",
      label: `Search: ${filters.searchText.trim()}`,
      remove: (f) => ({ ...f, searchText: "" }),
    });
  }

  return chips;
}
