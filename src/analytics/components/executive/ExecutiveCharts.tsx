/**
 * Executive charts — reusable AnalyticsChartPanel (metric / drill / export).
 * Does not recalculate KPIs; consumes AnalyticsResult from the cube.
 */

import type { AnalyticsFactRow, AnalyticsResult } from "../../services/query/queryTypes";
import AnalyticsChartPanel from "./AnalyticsChartPanel";

type Props = {
  overview: AnalyticsResult;
  byCustomer: AnalyticsResult;
  bySupplier: AnalyticsResult;
  byProduct: AnalyticsResult;
  byCollection: AnalyticsResult;
  byCustomerType: AnalyticsResult;
  bySalesperson: AnalyticsResult;
  filteredTransactions: AnalyticsFactRow[];
  comparisonLabel?: string | null;
};

export default function ExecutiveCharts({
  overview,
  byCustomer,
  bySupplier,
  byProduct,
  byCollection,
  byCustomerType,
  bySalesperson,
  filteredTransactions,
  comparisonLabel,
}: Props) {
  const facts = filteredTransactions;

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
      />
      <AnalyticsChartPanel
        title="Top Customers"
        result={byCustomer}
        groupBy="customer"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
      />
      <AnalyticsChartPanel
        title="Top Suppliers"
        result={bySupplier}
        groupBy="supplier"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
      />
      <AnalyticsChartPanel
        title="Top Products"
        result={byProduct}
        groupBy="product"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="bar"
        comparisonLabel={comparisonLabel}
      />
      <AnalyticsChartPanel
        title="Collections"
        result={byCollection}
        groupBy="collection"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="pie"
        comparisonLabel={comparisonLabel}
      />
      <AnalyticsChartPanel
        title="Customer Types"
        result={byCustomerType}
        groupBy="customerType"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="pie"
        comparisonLabel={comparisonLabel}
      />
      <AnalyticsChartPanel
        title="Salespersons"
        result={bySalesperson}
        groupBy="salesperson"
        facts={facts}
        defaultMetric="netRevenue"
        chartKind="line"
        comparisonLabel={comparisonLabel}
      />
    </div>
  );
}
