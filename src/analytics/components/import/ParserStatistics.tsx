/**
 * Statistics strip for parse preview (Sprint A3).
 */

import { memo } from "react";
import type { PreviewStatistics } from "../../models/parser";

type ParserStatisticsProps = {
  stats: PreviewStatistics;
};

function ParserStatistics({ stats }: ParserStatisticsProps) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">Statistics</h3>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Rows" value={stats.rows} />
        <Stat label="Unique invoices" value={stats.uniqueInvoices} />
        <Stat label="Unique customers" value={stats.uniqueCustomers} />
        <Stat label="Unique products" value={stats.uniqueProducts} />
        <Stat label="Unique suppliers" value={stats.uniqueSuppliers} />
        <Stat label="Unique brands" value={stats.uniqueBrands} />
        <Stat label="Unique collections" value={stats.uniqueCollections} />
        <Stat label="Unique salespersons" value={stats.uniqueSalespersons} />
        <Stat label="Earliest date" value={stats.earliestDate ?? "—"} />
        <Stat label="Latest date" value={stats.latestDate ?? "—"} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-gray-900">{value}</dd>
    </div>
  );
}

export default memo(ParserStatistics);
