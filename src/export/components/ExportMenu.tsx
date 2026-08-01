/**
 * Export format menu (Sprint A10).
 */

import { useState } from "react";
import type { ExportRequest, ExportResult } from "../models/ExportTypes";
import { ExportType } from "../models/ExportTypes";
import { prepareExport } from "../services/exportEngine";

type Props = {
  request: Omit<ExportRequest, "type">;
  className?: string;
  onDone?: (result: ExportResult) => void;
};

const OPTIONS = [
  { type: ExportType.PDF, label: "PDF" },
  { type: ExportType.EXCEL, label: "Excel" },
  { type: ExportType.CSV, label: "CSV" },
  { type: ExportType.PRINT, label: "Print" },
] as const;

export default function ExportMenu({ request, className, onDone }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (type: (typeof OPTIONS)[number]["type"]) => {
    setBusy(type);
    try {
      const result = await prepareExport(request, type);
      onDone?.(result);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={className} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {OPTIONS.map((opt) => (
        <button
          key={opt.type}
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void run(opt.type)}
        >
          {busy === opt.type ? "…" : opt.label}
        </button>
      ))}
    </div>
  );
}
