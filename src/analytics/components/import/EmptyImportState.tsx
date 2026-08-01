/**
 * Empty import state (Sprint A2).
 */

import { memo } from "react";

function EmptyImportState() {
  return (
    <div className="rounded-xl border border-dashed border-gray-200 bg-white px-6 py-14 text-center shadow-sm">
      <div
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl text-blue-600"
        aria-hidden
      >
        📂
      </div>
      <h2 className="mt-4 text-base font-semibold text-gray-900">
        No Analytics data has been imported yet.
      </h2>
      <p className="mt-2 text-sm text-gray-500">
        Upload one of the four approved Seaboxx files to begin.
      </p>
    </div>
  );
}

export default memo(EmptyImportState);
