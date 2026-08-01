/**
 * Optional Analytics enrichment via runAnalyticsQuery (Sprint A14).
 * Does not modify the Query Engine — consume only.
 */

import { buildExecutiveDemoFacts } from "../../analytics/services/executiveDashboardService";
import { runAnalyticsQuery } from "../../analytics/services/query/queryEngine";
import type { CustomerAnalyticsSummary } from "../models/Customer360Types";

export async function loadCustomerAnalyticsSummary(input: {
  customerId: string;
  customerName: string;
  fallback: CustomerAnalyticsSummary;
}): Promise<CustomerAnalyticsSummary> {
  try {
    const result = await runAnalyticsQuery(
      {
        metrics: ["netRevenue", "averageTicket", "invoices", "quantity"],
        groupBy: ["month"],
        filters: {
          customerCodes: [input.customerId],
          customers: [input.customerName],
        },
        comparison: "none",
        limit: 12,
      },
      { facts: buildExecutiveDemoFacts() }
    );

    if (!result.summary.filteredRowCount) {
      return input.fallback;
    }

    const monthly = result.chartReady.categories.map((month, i) => ({
      month,
      amount: result.chartReady.series[0]?.data[i] ?? 0,
    }));

    return {
      monthlyPurchases: monthly.length
        ? monthly
        : input.fallback.monthlyPurchases,
      salesTrendLabel: input.fallback.salesTrendLabel,
      averageOrderValue:
        result.totals.averageTicket ?? input.fallback.averageOrderValue,
      topProducts: input.fallback.topProducts,
      purchaseFrequencyLabel: input.fallback.purchaseFrequencyLabel,
      usingDemoData: true,
    };
  } catch {
    return input.fallback;
  }
}
