/**
 * Import source card (Sprint A2).
 */

import { memo } from "react";
import type { AnalyticsImportSourceType } from "../../models/import";
import {
  ANALYTICS_IMPORT_SOURCE_DESCRIPTIONS,
  ANALYTICS_IMPORT_SOURCE_LABELS,
} from "../../models/import";
import UploadArea from "./UploadArea";

export type ImportCardStatus = {
  statusLabel: string;
  lastImport: string;
  rows: string;
};

type ImportCardProps = {
  sourceType: AnalyticsImportSourceType;
  status: ImportCardStatus;
  busy?: boolean;
  previewEnabled?: boolean;
  onUpload: (sourceType: AnalyticsImportSourceType, file: File) => void;
  onPreview?: () => void;
};

function ImportCard({
  sourceType,
  status,
  busy,
  previewEnabled,
  onUpload,
  onPreview,
}: ImportCardProps) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:shadow-md">
      <h2 className="text-base font-semibold text-gray-900">
        {ANALYTICS_IMPORT_SOURCE_LABELS[sourceType]}
      </h2>
      <p className="mt-1 text-sm text-gray-500">
        {ANALYTICS_IMPORT_SOURCE_DESCRIPTIONS[sourceType]}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-gray-400">
            Status
          </dt>
          <dd className="mt-1 font-medium text-gray-800">{status.statusLabel}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-gray-400">
            Last Import
          </dt>
          <dd className="mt-1 font-medium text-gray-800">{status.lastImport}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-gray-400">Rows</dt>
          <dd className="mt-1 font-medium tabular-nums text-gray-800">
            {status.rows}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap gap-2">
        <UploadArea
          disabled={busy}
          onFileSelected={(file) => onUpload(sourceType, file)}
        />
        <button
          type="button"
          disabled={!previewEnabled}
          onClick={onPreview}
          title={
            previewEnabled
              ? "Show parsed preview"
              : "Upload a file to enable preview"
          }
          className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:text-gray-400"
        >
          Preview
        </button>
      </div>
    </section>
  );
}

export default memo(ImportCard);
