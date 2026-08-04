/**
 * HOW TO USE guide for Analytics surfaces (UI only).
 */

import { useState } from "react";

type Surface = "executive" | "comparison";

const CONTENT: Record<
  Surface,
  { title: string; steps: string[] }
> = {
  executive: {
    title: "How to use — Executive Dashboard",
    steps: [
      "1. Choose a period (or All Data).",
      "2. Optionally set Sales Channel, Rayon, Customer Type, and other filters.",
      "3. Click Apply Filters.",
      "4. Click any chart bar/slice for drill-down details.",
      "5. Use PNG or PDF on a chart to export that report only (not the whole page).",
    ],
  },
  comparison: {
    title: "How to use — Comparison Studio",
    steps: [
      "1. Enter a comparison name.",
      "2. Choose Period A.",
      "3. Choose Period B.",
      "4. Select at least one KPI.",
      "5. Choose a dimension (Customer, Sales Channel, Rayon, …).",
      "6. Optionally apply filters.",
      "7. Click Run Comparison.",
    ],
  },
};

type Props = {
  surface: Surface;
};

export default function AnalyticsHowToUse({ surface }: Props) {
  const [open, setOpen] = useState(false);
  const body = CONTENT[surface];

  return (
    <>
      <button
        type="button"
        className="ax-exec-btn-ghost"
        onClick={() => setOpen(true)}
      >
        How to use
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="ax-exec-card max-w-lg space-y-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-50">
                {body.title}
              </h2>
              <button
                type="button"
                className="ax-exec-btn-ghost"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
            <ol className="space-y-2 text-sm text-slate-300">
              {body.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
