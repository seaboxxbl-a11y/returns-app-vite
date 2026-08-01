/**
 * Demo Customer 360 catalog (Sprint A14).
 * Prepared read-only samples — no business calculations.
 */

import type {
  Customer360Bundle,
  Customer360ListItem,
} from "../models/Customer360Types";

function bundleOcean(): Customer360Bundle {
  return {
    customerId: "C101",
    usingDemoData: true,
    loadedAt: new Date().toISOString(),
    profile: {
      customerId: "C101",
      customerCode: "C101",
      customerName: "Ocean Retail Ltd",
      salesRepresentative: "A. Persand",
      creditLimit: 500000,
      outstandingBalance: 186500,
      accountStatus: "active",
      email: "accounts@oceanretail.mu",
      phone: "+230 5XXX XXXX",
      contactName: "Priya Seebaluck",
      deliveryAddress: ["12 Coastal Road", "Grand Baie", "Mauritius"],
      billingAddress: ["12 Coastal Road", "Grand Baie", "Mauritius"],
    },
    financial: {
      totalSales: 2450000,
      outstanding: 186500,
      overdue: 42000,
      paymentsReceived: 2263500,
      averagePaymentDelayDays: 11,
      creditUtilizationPercent: 37.3,
      currency: "MUR",
    },
    invoices: [
      {
        invoiceNumber: "V300101",
        invoiceDate: "2026-07-02",
        dueDate: "2026-08-01",
        amount: 125000,
        balance: 45000,
        status: "Partial",
      },
      {
        invoiceNumber: "V300205",
        invoiceDate: "2026-07-18",
        dueDate: "2026-08-17",
        amount: 98000,
        balance: 98000,
        status: "Open",
      },
      {
        invoiceNumber: "V299880",
        invoiceDate: "2026-06-10",
        dueDate: "2026-07-10",
        amount: 42000,
        balance: 42000,
        status: "Overdue",
      },
      {
        invoiceNumber: "R100088",
        invoiceDate: "2026-07-20",
        dueDate: "2026-07-20",
        amount: -8500,
        balance: 0,
        status: "Applied",
      },
    ],
    payments: [
      {
        paymentId: "PAY-9001",
        receiptNumber: "RCP-9001",
        method: "Bank Transfer",
        amount: 80000,
        collector: "Finance Desk",
        paymentDate: "2026-07-28",
        receiptPdfAvailable: true,
      },
      {
        paymentId: "PAY-8840",
        receiptNumber: "RCP-8840",
        method: "Cheque",
        amount: 55000,
        collector: "A. Persand",
        paymentDate: "2026-07-05",
        receiptPdfAvailable: true,
      },
    ],
    deliveries: [
      {
        deliveryNumber: "DEL-4401",
        invoiceNumber: "V300101",
        driver: "Jean Pierre",
        date: "2026-07-03",
        status: "Delivered",
        signedPod: true,
        photoCount: 2,
      },
      {
        deliveryNumber: "DEL-4412",
        invoiceNumber: "V300205",
        driver: "Rita Naidoo",
        date: "2026-07-19",
        status: "Pending",
        signedPod: false,
        photoCount: 0,
      },
    ],
    returns: [
      {
        reference: "RET-1188",
        reason: "Damaged packaging",
        status: "Resolved",
        date: "2026-06-22",
        resolution: "Credit note R100088 issued",
      },
    ],
    analytics: {
      monthlyPurchases: [
        { month: "2026-02", amount: 180000 },
        { month: "2026-03", amount: 210000 },
        { month: "2026-04", amount: 195000 },
        { month: "2026-05", amount: 240000 },
        { month: "2026-06", amount: 265000 },
        { month: "2026-07", amount: 290000 },
      ],
      salesTrendLabel: "Upward over last 6 months",
      averageOrderValue: 78500,
      topProducts: [
        { name: "Sparkling Brut", amount: 420000 },
        { name: "Whisky 12yo", amount: 310000 },
        { name: "Red Blend 75cl", amount: 255000 },
      ],
      purchaseFrequencyLabel: "Approx. 3–4 invoices / month",
      usingDemoData: true,
    },
    documents: [
      {
        id: "doc-stmt-1",
        name: "Statement Jul 2026",
        kind: "statement",
        date: "2026-07-31",
      },
      {
        id: "doc-rcp-9001",
        name: "Receipt RCP-9001",
        kind: "receipt",
        date: "2026-07-28",
      },
      {
        id: "doc-inv-300101",
        name: "Invoice V300101",
        kind: "invoice",
        date: "2026-07-02",
      },
      {
        id: "doc-pod-4401",
        name: "Signed POD DEL-4401",
        kind: "signedPod",
        date: "2026-07-03",
      },
      {
        id: "doc-cn-100088",
        name: "Credit Note R100088",
        kind: "creditNote",
        date: "2026-07-20",
      },
      {
        id: "doc-rpt-1",
        name: "Customer Purchases Report",
        kind: "report",
        date: "2026-07-29",
        href: "/analytics/reports",
      },
    ],
    timeline: [],
    notifications: [],
    aiSummary: {
      paragraphs: [
        "Ocean Retail Ltd remains an active account with healthy purchase frequency.",
        "Payments typically clear within about 11 days; a small overdue balance needs follow-up.",
        "Premium sparkling and whisky categories drive the majority of recent spend.",
      ],
      averagePaymentDelayLabel: "11 days average payment delay",
      purchaseTrendLabel: "Rising monthly purchases since Feb 2026",
      riskLevel: "medium",
      topCategories: ["Champagne / Sparkling", "Whisky", "Still Wine"],
      source: "insights-display",
    },
  };
}

function bundleHarbour(): Customer360Bundle {
  return {
    customerId: "C102",
    usingDemoData: true,
    loadedAt: new Date().toISOString(),
    profile: {
      customerId: "C102",
      customerCode: "C102",
      customerName: "Harbour Hotels",
      salesRepresentative: "S. Ram",
      creditLimit: 1200000,
      outstandingBalance: 412000,
      accountStatus: "overLimit",
      email: "finance@harbourhotels.mu",
      phone: "+230 2XXX XXXX",
      contactName: "Marc Duval",
      deliveryAddress: ["Harbour Front", "Port Louis", "Mauritius"],
    },
    financial: {
      totalSales: 5180000,
      outstanding: 412000,
      overdue: 155000,
      paymentsReceived: 4768000,
      averagePaymentDelayDays: 24,
      creditUtilizationPercent: 34.3,
      currency: "MUR",
    },
    invoices: [
      {
        invoiceNumber: "V300310",
        invoiceDate: "2026-07-01",
        dueDate: "2026-07-31",
        amount: 210000,
        balance: 210000,
        status: "Open",
      },
      {
        invoiceNumber: "V299100",
        invoiceDate: "2026-05-12",
        dueDate: "2026-06-11",
        amount: 155000,
        balance: 155000,
        status: "Overdue",
      },
    ],
    payments: [
      {
        paymentId: "PAY-9002",
        receiptNumber: "RCP-9002",
        method: "Cash",
        amount: 120000,
        collector: "Driver — Rita Naidoo",
        paymentDate: "2026-07-22",
        receiptPdfAvailable: true,
      },
    ],
    deliveries: [
      {
        deliveryNumber: "DEL-4390",
        invoiceNumber: "V300310",
        driver: "Jean Pierre",
        date: "2026-07-02",
        status: "Delivered",
        signedPod: true,
        photoCount: 1,
      },
    ],
    returns: [
      {
        reference: "RET-1201",
        reason: "Wrong assortment",
        status: "Open",
        date: "2026-07-15",
        resolution: "Pending warehouse review",
      },
    ],
    analytics: {
      monthlyPurchases: [
        { month: "2026-02", amount: 420000 },
        { month: "2026-03", amount: 390000 },
        { month: "2026-04", amount: 455000 },
        { month: "2026-05", amount: 510000 },
        { month: "2026-06", amount: 480000 },
        { month: "2026-07", amount: 520000 },
      ],
      salesTrendLabel: "Stable high volume",
      averageOrderValue: 145000,
      topProducts: [
        { name: "Moët / Champagne", amount: 980000 },
        { name: "House Red", amount: 420000 },
      ],
      purchaseFrequencyLabel: "Weekly deliveries",
      usingDemoData: true,
    },
    documents: [
      {
        id: "doc-h-1",
        name: "Statement Jul 2026",
        kind: "statement",
        date: "2026-07-31",
      },
      {
        id: "doc-h-2",
        name: "Invoice V300310",
        kind: "invoice",
        date: "2026-07-01",
      },
      {
        id: "doc-h-3",
        name: "Delivery Note DEL-4390",
        kind: "deliveryNote",
        date: "2026-07-02",
      },
    ],
    timeline: [],
    notifications: [],
    aiSummary: {
      paragraphs: [
        "Harbour Hotels is a high-volume HORECA account currently above preferred collection pace.",
        "Average payment delay of 24 days and an overdue balance elevate collection priority.",
        "Champagne-led baskets dominate; keep credit watch while protecting service levels.",
      ],
      averagePaymentDelayLabel: "24 days average payment delay",
      purchaseTrendLabel: "Stable high monthly run-rate",
      riskLevel: "high",
      topCategories: ["Champagne", "House Wines", "Spirits"],
      source: "insights-display",
    },
  };
}

function bundleIsland(): Customer360Bundle {
  return {
    customerId: "C103",
    usingDemoData: true,
    loadedAt: new Date().toISOString(),
    profile: {
      customerId: "C103",
      customerCode: "C103",
      customerName: "Island Wholesale",
      salesRepresentative: "N. Joy",
      creditLimit: 800000,
      outstandingBalance: 62000,
      accountStatus: "active",
      email: "orders@islandwholesale.mu",
      phone: "+230 5YYY YYYY",
      contactName: "Kevin Ling",
      deliveryAddress: ["Industrial Zone", "Plaine Lauzun"],
    },
    financial: {
      totalSales: 1680000,
      outstanding: 62000,
      overdue: 0,
      paymentsReceived: 1618000,
      averagePaymentDelayDays: 6,
      creditUtilizationPercent: 7.8,
      currency: "MUR",
    },
    invoices: [
      {
        invoiceNumber: "V300410",
        invoiceDate: "2026-07-25",
        dueDate: "2026-08-24",
        amount: 62000,
        balance: 62000,
        status: "Open",
      },
    ],
    payments: [
      {
        paymentId: "PAY-8890",
        receiptNumber: "RCP-8890",
        method: "Bank Transfer",
        amount: 48000,
        collector: "Finance Desk",
        paymentDate: "2026-07-12",
        receiptPdfAvailable: true,
      },
    ],
    deliveries: [
      {
        deliveryNumber: "DEL-4420",
        invoiceNumber: "V300410",
        driver: "Rita Naidoo",
        date: "2026-07-26",
        status: "Delivered",
        signedPod: true,
        photoCount: 0,
      },
    ],
    returns: [],
    analytics: {
      monthlyPurchases: [
        { month: "2026-02", amount: 110000 },
        { month: "2026-03", amount: 125000 },
        { month: "2026-04", amount: 118000 },
        { month: "2026-05", amount: 140000 },
        { month: "2026-06", amount: 132000 },
        { month: "2026-07", amount: 150000 },
      ],
      salesTrendLabel: "Steady growth",
      averageOrderValue: 54000,
      topProducts: [
        { name: "White Reserve", amount: 210000 },
        { name: "Rosé Summer", amount: 160000 },
      ],
      purchaseFrequencyLabel: "Bi-weekly orders",
      usingDemoData: true,
    },
    documents: [
      {
        id: "doc-i-1",
        name: "Invoice V300410",
        kind: "invoice",
        date: "2026-07-25",
      },
      {
        id: "doc-i-2",
        name: "Receipt RCP-8890",
        kind: "receipt",
        date: "2026-07-12",
      },
    ],
    timeline: [],
    notifications: [],
    aiSummary: {
      paragraphs: [
        "Island Wholesale is a low-risk wholesale account with prompt settlement.",
        "Outstanding is modest versus credit limit; purchase trend is gently rising.",
      ],
      averagePaymentDelayLabel: "6 days average payment delay",
      purchaseTrendLabel: "Gentle upward trend",
      riskLevel: "low",
      topCategories: ["White Wine", "Rosé"],
      source: "insights-display",
    },
  };
}

const BUNDLES: Record<string, () => Customer360Bundle> = {
  C101: bundleOcean,
  C102: bundleHarbour,
  C103: bundleIsland,
};

export function listDemoCustomers(): Customer360ListItem[] {
  return Object.values(BUNDLES).map((fn) => {
    const b = fn();
    return {
      customerId: b.customerId,
      customerCode: b.profile.customerCode,
      customerName: b.profile.customerName,
      outstandingBalance: b.profile.outstandingBalance,
      accountStatus: b.profile.accountStatus,
    };
  });
}

export function getDemoCustomerBundle(customerId: string): Customer360Bundle | null {
  const fn = BUNDLES[customerId];
  return fn ? fn() : null;
}
