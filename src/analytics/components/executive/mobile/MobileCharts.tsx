/**
 * Full-width mobile charts — lazy-loaded; same AnalyticsResult data as desktop.
 */

import { memo } from "react";
import type { AnalyticsFactRow, AnalyticsResult } from "../../../services/query/queryTypes";
import AnalyticsChartPanel, {
  type ChartExportContext,
} from "../AnalyticsChartPanel";
import LazyMount from "./LazyMount";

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

function MobileChartsInner({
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
  const ctx = exportContext ?? { comparisonLabel };

  const panels: {
    title: string;
    result: AnalyticsResult;
    groupBy:
      | "month"
      | "customer"
      | "supplier"
      | "product"
      | "collection"
      | "customerType"
      | "category";
    chartKind: "bar" | "pie";
  }[] = [
    {
      title: "Revenue by Month",
      result: overview,
      groupBy: "month",
      chartKind: "bar",
    },
    {
      title: "Top Customers",
      result: byCustomer,
      groupBy: "customer",
      chartKind: "bar",
    },
    {
      title: "Top Suppliers",
      result: bySupplier,
      groupBy: "supplier",
      chartKind: "bar",
    },
    {
      title: "Top Products",
      result: byProduct,
      groupBy: "product",
      chartKind: "bar",
    },
    {
      title: "Collections",
      result: byCollection,
      groupBy: "collection",
      chartKind: "pie",
    },
    {
      title: "Customer Types",
      result: byCustomerType,
      groupBy: "customerType",
      chartKind: "pie",
    },
    {
      title: "Sales Channel",
      result: bySalesChannel,
      groupBy: "category",
      chartKind: "bar",
    },
  ];

  return (
    <div className="ax-exec-m-charts space-y-4">
      {comparisonLabel && (
        <p className="text-xs text-amber-200/90">
          Charts show both periods together ({comparisonLabel}). Change the
          metric on any chart without affecting Revenue HT formulas.
        </p>
      )}
      {panels.map((p) => (
        <LazyMount key={p.title} minHeight={360}>
          <div className="ax-exec-m-chart-scroll">
            <AnalyticsChartPanel
              title={p.title}
              result={p.result}
              groupBy={p.groupBy}
              facts={facts}
              defaultMetric="netRevenue"
              chartKind={p.chartKind}
              comparisonLabel={comparisonLabel}
              exportContext={ctx}
              chartHeight={320}
            />
          </div>
        </LazyMount>
      ))}
    </div>
  );
}

const MobileCharts = memo(MobileChartsInner);
export default MobileCharts;
