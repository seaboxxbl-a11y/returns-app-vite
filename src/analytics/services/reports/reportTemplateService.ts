/**
 * Built-in report templates (Sprint A8).
 */

import {
  createEmptyReportDefinition,
  type ReportDefinition,
} from "../../models/reports/ReportDefinition";
import { cloneReportDefinition } from "./reportSerializer";

export type ReportTemplate = {
  id: string;
  name: string;
  description: string;
  definition: ReportDefinition;
};

function base(
  patch: Partial<ReportDefinition> & Pick<ReportDefinition, "name" | "reportType">
): ReportDefinition {
  return {
    ...createEmptyReportDefinition(),
    ...patch,
    filters: {
      ...createEmptyReportDefinition().filters,
      ...patch.filters,
    },
    layout: {
      ...createEmptyReportDefinition().layout,
      ...patch.layout,
      titleOverride: patch.name,
    },
  };
}

export const BUILTIN_REPORT_TEMPLATES: ReportTemplate[] = [
  {
    id: "tpl-monthly-sales",
    name: "Monthly Sales",
    description: "Net revenue, margin and invoices by month.",
    definition: base({
      name: "Monthly Sales",
      reportType: "sales",
      metrics: ["netRevenue", "grossRevenue", "margin", "marginPercent", "invoices"],
      groups: ["month"],
      sort: [{ columnId: "month", direction: "asc" }],
    }),
  },
  {
    id: "tpl-top-customers",
    name: "Top Customers",
    description: "Highest revenue customers this period.",
    definition: base({
      name: "Top Customers",
      reportType: "customer",
      metrics: ["netRevenue", "margin", "invoices", "averageInvoice", "customers"],
      groups: ["customer"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
      limit: 50,
    }),
  },
  {
    id: "tpl-top-products",
    name: "Top Products",
    description: "Products by revenue, cases and bottles.",
    definition: base({
      name: "Top Products",
      reportType: "product",
      metrics: ["netRevenue", "margin", "quantity", "cases", "bottles"],
      groups: ["product"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
      limit: 50,
    }),
  },
  {
    id: "tpl-top-suppliers",
    name: "Top Suppliers",
    description: "Supplier contribution and margin.",
    definition: base({
      name: "Top Suppliers",
      reportType: "supplier",
      metrics: ["netRevenue", "margin", "marginPercent", "quantity"],
      groups: ["supplier"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
      limit: 40,
    }),
  },
  {
    id: "tpl-salesperson-performance",
    name: "Salesperson Performance",
    description: "Revenue and invoices by salesperson.",
    definition: base({
      name: "Salesperson Performance",
      reportType: "salesperson",
      metrics: ["netRevenue", "margin", "invoices", "customers", "averageInvoice"],
      groups: ["salesperson"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
    }),
  },
  {
    id: "tpl-brand-performance",
    name: "Brand Performance",
    description: "Brand revenue and margin analysis.",
    definition: base({
      name: "Brand Performance",
      reportType: "brand",
      metrics: ["netRevenue", "margin", "marginPercent", "quantity"],
      groups: ["brand"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
    }),
  },
  {
    id: "tpl-warehouse-performance",
    name: "Warehouse Performance",
    description: "Warehouse throughput and stock value.",
    definition: base({
      name: "Warehouse Performance",
      reportType: "warehouse",
      metrics: ["netRevenue", "quantity", "cases", "outstandingBalance"],
      groups: ["warehouse"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
    }),
  },
  {
    id: "tpl-customer-purchases",
    name: "Customer Purchases",
    description: "Customer × product purchase detail.",
    definition: base({
      name: "Customer Purchases",
      reportType: "customer",
      metrics: ["netRevenue", "quantity", "cases", "bottles", "invoices"],
      groups: ["customer", "product"],
      sort: [{ columnId: "netRevenue", direction: "desc" }],
      limit: 100,
    }),
  },
  {
    id: "tpl-invoice-register",
    name: "Invoice Register",
    description: "Invoice activity with revenue and margin (V/R signed by engine).",
    definition: base({
      name: "Invoice Register",
      reportType: "invoice",
      metrics: ["netRevenue", "grossRevenue", "creditNotes", "invoices", "margin"],
      groups: ["month", "customer"],
      filters: {
        datePreset: "thisMonth",
        documentScope: "onlyInvoices",
        includeCreditNotes: true,
        documentType: "sale",
      },
      sort: [{ columnId: "netRevenue", direction: "desc" }],
    }),
  },
  {
    id: "tpl-credit-note-register",
    name: "Credit Note Register",
    description: "Credit note impact via Query Engine signed metrics.",
    definition: base({
      name: "Credit Note Register",
      reportType: "creditNote",
      metrics: ["creditNotes", "netRevenue", "invoices", "margin"],
      groups: ["month", "customer"],
      filters: {
        datePreset: "thisMonth",
        documentScope: "onlyCreditNotes",
        includeCreditNotes: true,
        documentType: "creditNote",
      },
      sort: [{ columnId: "creditNotes", direction: "desc" }],
    }),
  },
  {
    id: "tpl-margin-analysis",
    name: "Margin Analysis",
    description: "Margin and margin % by category and brand.",
    definition: base({
      name: "Margin Analysis",
      reportType: "margin",
      metrics: ["margin", "marginPercent", "netRevenue", "averageMargin"],
      groups: ["category", "brand"],
      sort: [{ columnId: "margin", direction: "desc" }],
    }),
  },
];

export function listReportTemplates(): ReportTemplate[] {
  return BUILTIN_REPORT_TEMPLATES.map((t) => ({
    ...t,
    definition: cloneReportDefinition(t.definition),
  }));
}

export function getReportTemplate(id: string): ReportTemplate | null {
  const found = BUILTIN_REPORT_TEMPLATES.find((t) => t.id === id);
  if (!found) return null;
  return { ...found, definition: cloneReportDefinition(found.definition) };
}
