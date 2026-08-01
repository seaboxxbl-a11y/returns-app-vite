import type { ReportFilter } from "../../models/reports/ReportFilter";

type Props = {
  filters: ReportFilter;
  onChange: (next: ReportFilter) => void;
};

function csv(value: string[] | undefined): string {
  return (value ?? []).join(", ");
}

function parseCsv(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ReportFilters({ filters, onChange }: Props) {
  const set = (patch: Partial<ReportFilter>) => onChange({ ...filters, ...patch });

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <span className="ax-rpt-label">Date preset</span>
          <select
            className="ax-rpt-input"
            value={filters.datePreset ?? "thisMonth"}
            onChange={(e) =>
              set({
                datePreset: e.target.value as ReportFilter["datePreset"],
              })
            }
          >
            <option value="thisMonth">This Month</option>
            <option value="lastMonth">Last Month</option>
            <option value="thisQuarter">This Quarter</option>
            <option value="thisYear">This Year</option>
            <option value="custom">Custom Date</option>
          </select>
        </div>
        {filters.datePreset === "custom" ? (
          <>
            <div>
              <span className="ax-rpt-label">From</span>
              <input
                type="date"
                className="ax-rpt-input"
                value={filters.dateFrom ?? ""}
                onChange={(e) => set({ dateFrom: e.target.value || null })}
              />
            </div>
            <div>
              <span className="ax-rpt-label">To</span>
              <input
                type="date"
                className="ax-rpt-input"
                value={filters.dateTo ?? ""}
                onChange={(e) => set({ dateTo: e.target.value || null })}
              />
            </div>
          </>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(
          [
            ["customers", "Customer"],
            ["suppliers", "Supplier"],
            ["brands", "Brand"],
            ["categories", "Category"],
            ["salespersons", "Salesperson"],
            ["warehouses", "Warehouse"],
            ["products", "Product"],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <span className="ax-rpt-label">{label}</span>
            <input
              className="ax-rpt-input"
              placeholder="Comma-separated"
              value={csv(filters[key])}
              onChange={(e) => set({ [key]: parseCsv(e.target.value) })}
            />
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="ax-rpt-label">Invoice prefix</span>
          <input
            className="ax-rpt-input"
            placeholder="e.g. V or R (search only)"
            value={filters.invoicePrefix ?? ""}
            onChange={(e) => set({ invoicePrefix: e.target.value || null })}
          />
        </div>
        <div>
          <span className="ax-rpt-label">Document type</span>
          <select
            className="ax-rpt-input"
            value={filters.documentType ?? "any"}
            onChange={(e) =>
              set({
                documentType: e.target.value as ReportFilter["documentType"],
              })
            }
          >
            <option value="any">Any</option>
            <option value="sale">Sale (intent)</option>
            <option value="creditNote">Credit note (intent)</option>
          </select>
        </div>
        <div>
          <span className="ax-rpt-label">Document scope</span>
          <select
            className="ax-rpt-input"
            value={filters.documentScope ?? "all"}
            onChange={(e) =>
              set({
                documentScope: e.target.value as ReportFilter["documentScope"],
              })
            }
          >
            <option value="all">All documents</option>
            <option value="onlyInvoices">Only invoices (intent)</option>
            <option value="onlyCreditNotes">Only credit notes (intent)</option>
          </select>
        </div>
        <div>
          <span className="ax-rpt-label">Include credit notes</span>
          <select
            className="ax-rpt-input"
            value={filters.includeCreditNotes === false ? "no" : "yes"}
            onChange={(e) => set({ includeCreditNotes: e.target.value === "yes" })}
          >
            <option value="yes">Yes (engine signed V+/R−)</option>
            <option value="no">Intent only — engine still signs</option>
          </select>
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        Document scope is stored for preview/export metadata. Revenue signs always
        come from the Universal Query Engine — this builder never classifies V/R.
      </p>
    </div>
  );
}
