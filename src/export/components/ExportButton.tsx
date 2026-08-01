/**
 * Reusable export trigger button (Sprint A10).
 * Not wired into existing modules — available for future integration.
 */

import { useState } from "react";
import type { ExportRequest, ExportResult, ExportType } from "../models/ExportTypes";
import { prepareExport } from "../services/exportEngine";

type Props = {
  request: Omit<ExportRequest, "type"> | ExportRequest;
  type: ExportType;
  label?: string;
  className?: string;
  onDone?: (result: ExportResult) => void;
  onError?: (message: string) => void;
};

export default function ExportButton({
  request,
  type,
  label,
  className,
  onDone,
  onError,
}: Props) {
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void prepareExport(request, type)
          .then((result) => {
            if (!result.ok) {
              onError?.(result.message || "Export failed");
            }
            onDone?.(result);
          })
          .catch((err: unknown) => {
            onError?.(err instanceof Error ? err.message : String(err));
          })
          .finally(() => setBusy(false));
      }}
    >
      {busy ? "Exporting…" : label ?? `Export ${String(type).toUpperCase()}`}
    </button>
  );
}
