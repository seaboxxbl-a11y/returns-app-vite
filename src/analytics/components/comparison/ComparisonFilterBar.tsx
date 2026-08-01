/**
 * Filter / search bar for Side A and Side B (Sprint A7).
 */

import type { ComparisonFilter } from "../../models/comparison/ComparisonFilter";
import type { ComparisonModeKind } from "../../models/comparison/ComparisonRequest";
import type { ComparisonSearchDomain } from "../../models/comparison/ComparisonFilter";

type Props = {
  mode: ComparisonModeKind;
  filtersA: ComparisonFilter;
  filtersB: ComparisonFilter;
  onChangeA: (next: ComparisonFilter) => void;
  onChangeB: (next: ComparisonFilter) => void;
  onModeChange: (mode: ComparisonModeKind) => void;
};

const DOMAINS: { id: ComparisonSearchDomain; label: string }[] = [
  { id: "customers", label: "Customers" },
  { id: "products", label: "Products" },
  { id: "suppliers", label: "Suppliers" },
  { id: "brands", label: "Brands" },
  { id: "collections", label: "Collections" },
  { id: "salespersons", label: "Salespersons" },
];

function SideFilters({
  title,
  value,
  onChange,
}: {
  title: string;
  value: ComparisonFilter;
  onChange: (next: ComparisonFilter) => void;
}) {
  const applySearch = (text: string, domain: ComparisonSearchDomain | null) => {
    const tokens = text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next: ComparisonFilter = {
      ...value,
      searchText: text || null,
      searchDomain: domain,
    };
    if (domain === "customers") next.customers = tokens;
    if (domain === "products") next.products = tokens;
    if (domain === "suppliers") next.suppliers = tokens;
    if (domain === "brands") next.brands = tokens;
    if (domain === "collections") next.collections = tokens;
    if (domain === "salespersons") next.salespersons = tokens;
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <span className="ax-cmp-label">{title}</span>
      <select
        className="ax-cmp-input"
        value={value.searchDomain ?? "customers"}
        onChange={(e) =>
          applySearch(
            value.searchText ?? "",
            e.target.value as ComparisonSearchDomain
          )
        }
      >
        {DOMAINS.map((d) => (
          <option key={d.id} value={d.id}>
            Search {d.label}
          </option>
        ))}
      </select>
      <input
        className="ax-cmp-input"
        placeholder="Names or codes, comma-separated"
        value={value.searchText ?? ""}
        onChange={(e) =>
          applySearch(e.target.value, value.searchDomain ?? "customers")
        }
      />
    </div>
  );
}

export default function ComparisonFilterBar({
  mode,
  filtersA,
  filtersB,
  onChangeA,
  onChangeB,
  onModeChange,
}: Props) {
  return (
    <div className="space-y-3">
      <div>
        <span className="ax-cmp-label">Comparison mode</span>
        <select
          className="ax-cmp-input"
          value={mode}
          onChange={(e) => onModeChange(e.target.value as ComparisonModeKind)}
        >
          <option value="periodVsPeriod">Period vs Period</option>
          <option value="entityVsEntity">Entity vs Entity</option>
          <option value="selectionVsSelection">Selection vs Selection</option>
        </select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <SideFilters title="Side A filters" value={filtersA} onChange={onChangeA} />
        <SideFilters
          title="Side B filters"
          value={filtersB}
          onChange={onChangeB}
        />
      </div>
    </div>
  );
}
