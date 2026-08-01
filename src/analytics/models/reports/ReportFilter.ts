/**
 * Report filters (Sprint A8).
 * Document-type intent is stored for UI/export; V/R signing stays in Query Engine.
 */

export type ReportDocumentScope =
  | "all"
  | "onlyInvoices"
  | "onlyCreditNotes";

export type ReportFilter = {
  dateFrom?: string | null;
  dateTo?: string | null;
  datePreset?:
    | "thisMonth"
    | "lastMonth"
    | "thisQuarter"
    | "thisYear"
    | "custom"
    | null;
  customers?: string[];
  suppliers?: string[];
  brands?: string[];
  categories?: string[];
  salespersons?: string[];
  warehouses?: string[];
  products?: string[];
  /** Free-text invoice prefix search — passed as searchText to the engine. */
  invoicePrefix?: string | null;
  documentType?: "sale" | "creditNote" | "any" | null;
  documentScope?: ReportDocumentScope;
  /** When false, still uses engine defaults (signed metrics). Intent only for export meta. */
  includeCreditNotes?: boolean;
  searchText?: string | null;
};
