/**
 * Dry-run summary panel (Sprint A4).
 */

import { memo } from "react";
import type { ImportResult } from "../../models/import/ImportResult";
import { ANALYTICS_IMPORT_SOURCE_LABELS } from "../../models/import";

type DryRunSummaryProps = {
  result: ImportResult;
};

function DryRunSummary({ result }: DryRunSummaryProps) {
  const s = result.statistics;
  const d = result.duplicates;
  return (
    <section className="rounded-xl border border-amber-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">
        {result.dryRun ? "Dry Run Summary" : "Duplicate Summary"}
      </h3>
      <p className="mt-1 text-xs text-gray-500">
        {ANALYTICS_IMPORT_SOURCE_LABELS[result.importType]} ·{" "}
        {result.dryRun ? "Nothing saved yet" : result.message}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
        <Stat label="Rows scanned" value={s.rowsScanned} />
        <Stat label="New invoices" value={s.newInvoices} />
        <Stat label="Existing invoices" value={s.existingInvoices} />
        <Stat label="New customers" value={s.newCustomers} />
        <Stat label="Existing customers" value={s.existingCustomers} />
        <Stat label="New products" value={s.newProducts} />
        <Stat label="Existing products" value={s.existingProducts} />
        <Stat label="New suppliers" value={s.newSuppliers} />
        <Stat label="Existing suppliers" value={s.existingSuppliers} />
        <Stat label="New payments" value={s.newPayments} />
        <Stat label="Existing payments" value={s.existingPayments} />
        <Stat label="Warnings" value={s.warnings} />
        <Stat label="Errors" value={s.errors} />
        <Stat label="Estimated writes" value={s.estimatedWriteCount} />
        <Stat
          label="Estimated duration"
          value={`${(s.estimatedDurationMs / 1000).toFixed(1)}s`}
        />
        <Stat label="Duplicates (DB)" value={d.total} />
      </dl>
      {result.errors.length > 0 && (
        <ul className="mt-3 max-h-24 space-y-1 overflow-auto text-xs text-red-700">
          {result.errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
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

export default memo(DryRunSummary);
