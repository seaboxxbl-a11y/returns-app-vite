import { useState } from "react";
import type { Customer360Bundle } from "../models/Customer360Types";
import {
  ExportType,
  exportCustomer360,
} from "../services/customer360Export";

type Props = {
  bundle: Customer360Bundle;
};

export default function Customer360Toolbar({ bundle }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (type: (typeof ExportType)[keyof typeof ExportType]) => {
    setBusy(type);
    try {
      await exportCustomer360(bundle, type);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {bundle.usingDemoData ? (
        <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200">
          Demo / aggregated
        </span>
      ) : null}
      <button
        type="button"
        className="c360-btn-ghost"
        disabled={Boolean(busy)}
        onClick={() => void run(ExportType.PDF)}
      >
        PDF
      </button>
      <button
        type="button"
        className="c360-btn-ghost"
        disabled={Boolean(busy)}
        onClick={() => void run(ExportType.EXCEL)}
      >
        Excel
      </button>
      <button
        type="button"
        className="c360-btn-ghost"
        disabled={Boolean(busy)}
        onClick={() => void run(ExportType.CSV)}
      >
        CSV
      </button>
      <button
        type="button"
        className="c360-btn-ghost"
        disabled={Boolean(busy)}
        onClick={() => void run(ExportType.PRINT)}
      >
        Print
      </button>
    </div>
  );
}
