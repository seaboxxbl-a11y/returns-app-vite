/**
 * Parser preview meta panel (Sprint A3).
 */

import { memo } from "react";
import type { ParserResult } from "../../models/parser";
import { ANALYTICS_IMPORT_SOURCE_LABELS } from "../../models/import";
import type { AnalyticsImportSourceType } from "../../models/import";
import { summarizeParserResult } from "../../services/parser/previewBuilder";

type ParserPreviewPanelProps = {
  result: ParserResult;
};

function ParserPreviewPanel({ result }: ParserPreviewPanelProps) {
  const s = summarizeParserResult(result);
  const label =
    ANALYTICS_IMPORT_SOURCE_LABELS[
      result.importType as AnalyticsImportSourceType
    ] ?? result.importType;

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">Data Preview</h3>
      <p className="mt-1 text-xs text-gray-500">
        In-memory only — nothing has been saved.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
        <Item label="File Name" value={s.fileName} />
        <Item label="Import Type" value={label} />
        <Item label="Worksheet Name" value={s.worksheetName} />
        <Item label="Rows Read" value={String(s.rowsRead)} />
        <Item label="Rows Ignored" value={String(s.rowsIgnored)} />
        <Item label="Date Range" value={s.dateRange} />
        <Item label="Unique Customers" value={String(s.uniqueCustomers)} />
        <Item label="Unique Products" value={String(s.uniqueProducts)} />
        <Item label="Unique Suppliers" value={String(s.uniqueSuppliers)} />
        <Item label="Unique Salespersons" value={String(s.uniqueSalespersons)} />
        <Item label="Unique Invoices" value={String(s.uniqueInvoices)} />
        <Item
          label="Duration"
          value={`${(result.durationMs / 1000).toFixed(2)}s`}
        />
      </dl>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <IssueList
          title="Errors"
          items={result.issues
            .filter((i) => i.severity === "error")
            .map((i) => i.message)}
          tone="error"
        />
        <IssueList
          title="Warnings"
          items={result.issues
            .filter((i) => i.severity === "warning")
            .map((i) => i.message)
            .slice(0, 50)}
          tone="warning"
        />
      </div>

      <div className="mt-4">
        <h4 className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Column mapping
        </h4>
        <ul className="mt-2 flex flex-wrap gap-2 text-xs text-gray-700">
          {result.columnMatches.map((m) => (
            <li
              key={`${m.targetField}-${m.sourceIndex}`}
              className="rounded-md bg-gray-100 px-2 py-1"
            >
              <span className="font-medium">{m.targetField}</span>
              <span className="text-gray-400"> ← </span>
              {m.sourceHeader}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-gray-900 break-all">{value}</dd>
    </div>
  );
}

function IssueList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "error" | "warning";
}) {
  const color = tone === "error" ? "text-red-700" : "text-amber-800";
  return (
    <div>
      <h4 className={`text-xs font-semibold uppercase tracking-wide ${color}`}>
        {title} ({items.length})
      </h4>
      {items.length === 0 ? (
        <p className="mt-1 text-xs text-gray-400">None</p>
      ) : (
        <ul className={`mt-1 max-h-32 space-y-0.5 overflow-auto text-xs ${color}`}>
          {items.map((msg, i) => (
            <li key={`${msg}-${i}`}>{msg}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default memo(ParserPreviewPanel);
