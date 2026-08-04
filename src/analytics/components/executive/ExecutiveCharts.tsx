/**
 * Executive charts — reusable AnalyticsChartPanel (metric / drill / export).
 * Does not recalculate KPIs; consumes AnalyticsResult from the cube.
 * Sales Channel replaces Salesperson (Journal has no salesperson).
 */

import type { AnalyticsFactRow, AnalyticsResult } from "../../services/query/queryTypes";
import AnalyticsChartPanel, {
  type ChartExportContext,
} from "./AnalyticsChartPanel";

type Props = {
  overview: AnalyticsResult;
  byCustomer: AnalyticsResult;
  bySupplier: AnalyticsResult;
  byProduct: AnalyticsResult;
  byCollection: AnalyticsResult;
  byCustomerType: AnalyticsResult;
  bySalesChannel: AnalyticsResult;
  filteredTransactions: AnalyticsFactRow[];
  comparisonLabel?: string | null;
  exportContext?: ChartExportContext | null;
};

export default function ExecutiveCharts({
  overview,
  byCustomer,
  bySupplier,
  byProduct,
  byCollection,
  byCustomerType,
  bySalesChannel,
  filteredTransactions,
  comparisonLabel,
  exportContext,
}: Props) {
  const facts = filteredTransactions;
  const ctx = exportContext ?? {
    comparisonLabel,
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {comparisonLabel && (
        <p className="text-xs text-amber-200/90 lg:col-span-2">
          Charts show both periods together ({comparisonLabel}). Change the
          metric on any chart without affecting Revenue HT formulas.
        </p>
      )}

      <AnalyticsChartPanel
        title="Revenue by Month"
        result={overview}
        groupBy="month"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Top Customers"
        result={byCustomer}
        groupBy="customer"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Top Suppliers"
        result={bySupplier}
        groupBy="supplier"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Top Products"
        result={byProduct}
        groupBy="product"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Collections"
        result={byCollection}
        groupBy="collection"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="pie"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Customer Types"
        result={byCustomerType}
        groupBy="customerType"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="pie"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
      <AnalyticsChartPanel
        title="Sales Channel"
        result={bySalesChannel}
        groupBy="category"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
        exportContext={ctx}
      />
    </div>
  );
}
