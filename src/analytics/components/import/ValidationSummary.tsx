/**
 * Validation summary panel (Sprint A2).
 */

import { memo } from "react";
import type { AnalyticsValidationResult } from "../../models/import";

type ValidationSummaryProps = {
  validation: AnalyticsValidationResult | null;
};

function ValidationSummary({ validation }: ValidationSummaryProps) {
  if (!validation) return null;
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">Validation Summary</h3>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-gray-400">Issues</dt>
          <dd className="font-medium tabular-nums text-gray-800">
            {validation.issueCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-400">Errors</dt>
          <dd className="font-medium tabular-nums text-red-700">
            {validation.errorCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-400">Warnings</dt>
          <dd className="font-medium tabular-nums text-amber-700">
            {validation.warningCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-400">Result</dt>
          <dd className="font-medium text-gray-800">
            {validation.ok ? "Passed" : "Failed"}
          </dd>
        </div>
      </dl>
      {validation.issues.length > 0 && (
        <ul className="mt-3 max-h-40 space-y-1 overflow-auto text-xs text-gray-600">
          {validation.issues.slice(0, 20).map((issue, i) => (
            <li key={`${issue.code}-${i}`}>
              [{issue.severity}] {issue.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default memo(ValidationSummary);
