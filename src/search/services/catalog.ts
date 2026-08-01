/**
 * In-memory search catalog (Sprint A11).
 * Placeholder index for providers — no Firestore, no business calculations.
 * Modules can later register richer indexes via registerSearchDocuments().
 */

import type { SearchResult } from "../models/SearchTypes";

const EXTRA: SearchResult[] = [];

export function registerSearchDocuments(docs: SearchResult[]): void {
  EXTRA.push(...docs);
}

export function clearRegisteredSearchDocuments(): void {
  EXTRA.length = 0;
}

export function getPlatformCatalog(): SearchResult[] {
  const base: SearchResult[] = [
    // Invoices / credit notes
    {
      id: "inv-v300101",
      kind: "invoice",
      group: "invoices",
      title: "V300101",
      subtitle: "Invoice · Ocean Retail Ltd",
      keywords: ["invoice", "v300101", "ocean"],
      href: "/credit-control",
    },
    {
      id: "inv-v300205",
      kind: "invoice",
      group: "invoices",
      title: "V300205",
      subtitle: "Invoice · Harbour Hotels",
      keywords: ["invoice", "v300205", "harbour"],
      href: "/credit-control",
    },
    {
      id: "cn-r100088",
      kind: "creditNote",
      group: "invoices",
      title: "R100088",
      subtitle: "Credit Note · Island Wholesale",
      keywords: ["credit", "note", "r100088"],
      href: "/credit-control",
    },
    // Customers
    {
      id: "cust-ocean",
      kind: "customer",
      group: "customers",
      title: "Ocean Retail Ltd",
      subtitle: "Customer · C101",
      keywords: ["customer", "ocean", "retail", "c101"],
      href: "/credit-control/customers",
    },
    {
      id: "cust-harbour",
      kind: "customer",
      group: "customers",
      title: "Harbour Hotels",
      subtitle: "Customer · C102 · HORECA",
      keywords: ["customer", "harbour", "hotels", "c102"],
      href: "/credit-control/customers",
    },
    {
      id: "cust-island",
      kind: "customer",
      group: "customers",
      title: "Island Wholesale",
      subtitle: "Customer · C103",
      keywords: ["customer", "island", "wholesale", "c103"],
      href: "/credit-control/customers",
    },
    // Suppliers
    {
      id: "sup-maison",
      kind: "supplier",
      group: "sales",
      title: "Maison Nord",
      subtitle: "Supplier",
      keywords: ["supplier", "maison", "nord"],
      href: "/supplier-ledger",
    },
    {
      id: "sup-vineyard",
      kind: "supplier",
      group: "sales",
      title: "Vineyard Co",
      subtitle: "Supplier",
      keywords: ["supplier", "vineyard"],
      href: "/supplier-ledger",
    },
    // Drivers
    {
      id: "drv-jean",
      kind: "driver",
      group: "drivers",
      title: "Jean Pierre",
      subtitle: "Driver",
      keywords: ["driver", "jean", "pierre"],
      href: "/deliveries-v3",
    },
    {
      id: "drv-rita",
      kind: "driver",
      group: "drivers",
      title: "Rita Naidoo",
      subtitle: "Driver",
      keywords: ["driver", "rita", "naidoo"],
      href: "/deliveries-v3",
    },
    // Salespersons
    {
      id: "sp-persand",
      kind: "salesperson",
      group: "sales",
      title: "A. Persand",
      subtitle: "Salesperson",
      keywords: ["salesperson", "persand", "sales"],
      href: "/analytics/executive",
    },
    {
      id: "sp-ram",
      kind: "salesperson",
      group: "sales",
      title: "S. Ram",
      subtitle: "Salesperson",
      keywords: ["salesperson", "ram"],
      href: "/analytics/executive",
    },
    // Products / brands / categories
    {
      id: "prd-sparkling",
      kind: "product",
      group: "products",
      title: "Sparkling Brut",
      subtitle: "Product · P203",
      keywords: ["product", "sparkling", "brut", "p203"],
      href: "/analytics/reports",
    },
    {
      id: "prd-whisky",
      kind: "product",
      group: "products",
      title: "Whisky 12yo",
      subtitle: "Product · P205",
      keywords: ["product", "whisky", "p205"],
      href: "/analytics/reports",
    },
    {
      id: "br-seaboxx",
      kind: "brand",
      group: "products",
      title: "Seaboxx",
      subtitle: "Brand",
      keywords: ["brand", "seaboxx"],
      href: "/analytics/insights",
    },
    {
      id: "br-moet",
      kind: "brand",
      group: "products",
      title: "Moët",
      subtitle: "Brand · Champagne",
      keywords: ["brand", "moet", "moët", "champagne"],
      href: "/analytics/insights",
    },
    {
      id: "cat-premium",
      kind: "category",
      group: "products",
      title: "Premium",
      subtitle: "Category",
      keywords: ["category", "premium"],
      href: "/analytics/reports",
    },
    // Payments
    {
      id: "pay-9001",
      kind: "payment",
      group: "payments",
      title: "PAY-9001",
      subtitle: "Payment · Ocean Retail Ltd",
      keywords: ["payment", "pay-9001", "ocean"],
      href: "/credit-control/workbench",
    },
    {
      id: "pay-9002",
      kind: "payment",
      group: "payments",
      title: "PAY-9002",
      subtitle: "Payment · Harbour Hotels",
      keywords: ["payment", "pay-9002"],
      href: "/credit-control/workbench",
    },
    // Deliveries
    {
      id: "del-4401",
      kind: "delivery",
      group: "deliveries",
      title: "DEL-4401",
      subtitle: "Delivery · Goodlands",
      keywords: ["delivery", "del-4401", "goodlands"],
      href: "/deliveries-v3",
    },
    {
      id: "del-4402",
      kind: "delivery",
      group: "deliveries",
      title: "DEL-4402",
      subtitle: "Delivery · North",
      keywords: ["delivery", "del-4402"],
      href: "/deliveries-v3",
    },
    // Returns
    {
      id: "ret-1201",
      kind: "return",
      group: "returns",
      title: "RET-1201",
      subtitle: "Return · Damaged",
      keywords: ["return", "ret-1201"],
      href: "/dashboard",
    },
    // Reports
    {
      id: "rpt-monthly-sales",
      kind: "report",
      group: "reports",
      title: "Monthly Sales",
      subtitle: "Report Builder template",
      keywords: ["report", "monthly", "sales"],
      href: "/analytics/reports",
    },
    {
      id: "rpt-top-customers",
      kind: "report",
      group: "reports",
      title: "Top Customers",
      subtitle: "Report Builder template",
      keywords: ["report", "top", "customers"],
      href: "/analytics/reports",
    },
    {
      id: "rpt-cc",
      kind: "report",
      group: "reports",
      title: "Credit Control Reports",
      subtitle: "Credit Control",
      keywords: ["report", "credit", "control"],
      href: "/credit-control/reports",
    },
    // Analytics destinations
    {
      id: "ax-executive",
      kind: "analytics",
      group: "analytics",
      title: "Executive Dashboard",
      subtitle: "Analytics",
      keywords: ["analytics", "executive", "dashboard"],
      href: "/analytics/executive",
    },
    {
      id: "ax-comparison",
      kind: "analytics",
      group: "analytics",
      title: "Comparison Studio",
      subtitle: "Analytics",
      keywords: ["analytics", "comparison", "studio"],
      href: "/analytics/comparison-studio",
    },
    {
      id: "ax-insights",
      kind: "analytics",
      group: "analytics",
      title: "Seaboxx Insights",
      subtitle: "Analytics",
      keywords: ["analytics", "insights", "assistant"],
      href: "/analytics/insights",
    },
    {
      id: "ax-import",
      kind: "analytics",
      group: "analytics",
      title: "Analytics Import Centre",
      subtitle: "Analytics",
      keywords: ["analytics", "import", "centre"],
      href: "/analytics/import-centre",
    },
    {
      id: "ax-reports",
      kind: "analytics",
      group: "analytics",
      title: "Report Builder",
      subtitle: "Analytics",
      keywords: ["analytics", "report", "builder"],
      href: "/analytics/reports",
    },
  ];

  return [...base, ...EXTRA];
}
