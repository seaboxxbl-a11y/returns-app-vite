/**
 * Reusable import error states (Sprint A2).
 */

import { memo } from "react";
import type { AnalyticsImportErrorCode } from "../../models/import";

const ERROR_COPY: Record<
  AnalyticsImportErrorCode,
  { title: string; description: string }
> = {
  invalid_file: {
    title: "Invalid File",
    description: "The selected file is not a supported Analytics import file.",
  },
  wrong_worksheet: {
    title: "Wrong Worksheet",
    description: "The workbook does not contain the expected worksheet.",
  },
  validation_failed: {
    title: "Validation Failed",
    description: "One or more rows failed validation checks.",
  },
  duplicate_file: {
    title: "Duplicate File",
    description: "This file appears to have already been imported.",
  },
  import_failed: {
    title: "Import Failed",
    description: "The import could not be completed.",
  },
  unknown_error: {
    title: "Unknown Error",
    description: "Something went wrong. Try again or contact support.",
  },
};

type ImportErrorStateProps = {
  code: AnalyticsImportErrorCode | null;
  detail?: string | null;
  onDismiss?: () => void;
};

function ImportErrorState({ code, detail, onDismiss }: ImportErrorStateProps) {
  if (!code) return null;
  const copy = ERROR_COPY[code];
  return (
    <div
      className="rounded-xl border border-red-100 bg-white p-5 shadow-sm"
      role="alert"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-red-800">{copy.title}</h3>
          <p className="mt-1 text-sm text-red-700">{copy.description}</p>
          {detail ? (
            <p className="mt-2 text-xs text-red-600">{detail}</p>
          ) : null}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

export default memo(ImportErrorState);
