/**
 * Analytics UI labels — centralised for future i18n (Phase 1: English only).
 */

export const analyticsLabels = {
  moduleName: "Analytics",
  backToDashboard: "Back to Dashboard",
  filters: "Filters",
  filtersTitle: "Dashboard filters",
  showFilters: "Show filters",
  hideFilters: "Hide filters",
  applyFilters: "Apply Filters",
  clearFilters: "Clear Filters",
  close: "Close",
  sections: {
    kpis: "Key metrics",
    charts: "Charts",
    tables: "Tables",
  },
  pages: {
    executive: {
      title: "Executive Dashboard",
      subtitle:
        "Powered by the Universal Analytics Query Engine — credit notes signed automatically.",
    },
    customers: {
      title: "Customer Analysis",
      subtitle: "Customer performance and trends from imported sales facts.",
    },
    customerDetail: {
      title: "Customer Intelligence",
      backToCustomers: "Back to Customer Analysis",
    },
    products: {
      title: "Products & Suppliers",
      subtitle: "Product, supplier, brand and collection analysis.",
    },
    dataQuality: {
      title: "Data Quality",
      subtitle: "Read-only checks to detect import problems. No data is modified.",
    },
    importCentre: {
      title: "Import Centre",
      subtitle:
        "Parse, analyse duplicates, then import safely into Analytics collections only.",
    },
    comparison: {
      title: "Comparison Studio",
      subtitle: "Guided comparisons — periods, KPIs, and dimensions.",
    },
    reports: {
      title: "Report Builder",
      subtitle: "Enterprise reports from Analytics data.",
    },
    insights: {
      title: "Seaboxx Insights",
      subtitle: "Business intelligence assistant — questions become Query Engine requests.",
    },
  },
  customerDetail: {
    overview: {
      customerName: "Customer name",
      customerCode: "Customer code",
      customerType: "Customer type",
      salesRep: "Sales representative",
      firstPurchase: "First purchase",
      lastPurchase: "Last purchase",
      totalPurchases: "Total purchases",
      totalRevenue: "Total revenue",
      totalMargin: "Total margin",
      avgMargin: "Average margin %",
      avgOrder: "Average order value",
      avgMonthly: "Average monthly spend",
    },
    trend: {
      granularity: "Purchase trend period",
      monthly: "Monthly",
      weekly: "Weekly",
      yearly: "Yearly",
      revenue: "Revenue",
      empty: "No purchase trend for the selected filters.",
    },
    sections: {
      overview: "Customer overview",
      purchaseTrend: "Purchase trend",
      yearComparison: "Year comparison",
      products: "Top products",
      collections: "Collection performance",
      lostProducts: "Lost products",
      activity: "Customer activity",
      insights: "Sales insights",
    },
    products: {
      product: "Product",
      revenue: "Revenue",
      quantity: "Quantity",
      margin: "Margin %",
      trend: "Trend",
      empty: "No product purchases in the selected period.",
    },
    collections: {
      collection: "Collection",
      revenue: "Revenue",
      share: "Share",
      trend: "Trend",
      empty: "No collection data for the selected period.",
    },
    lostProducts: {
      product: "Product",
      lastPurchase: "Last purchase",
      revenueLost: "Revenue lost",
      qtyPrevious: "Qty previously bought",
      empty: "No lost products detected for this period.",
    },
    activity: {
      empty: "No recent purchases for the selected filters.",
    },
  },
} as const;
