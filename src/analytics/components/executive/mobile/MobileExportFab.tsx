/**
 * Floating export actions — Excel / PDF / CSV (same export handlers as desktop).
 */

import { memo, useEffect, useState } from "react";

type Props = {
  onExport: (format: "excel" | "pdf" | "csv") => void;
  busy?: boolean;
};

function MobileExportFabInner({ onExport, busy }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const t = window.setTimeout(() => {
      document.addEventListener("pointerdown", close);
    }, 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);

  return (
    <div
      className={`ax-exec-m-fab ${open ? "is-open" : ""}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {open && (
        <div className="ax-exec-m-fab-menu" role="menu">
          {(
            [
              ["excel", "Excel"],
              ["pdf", "PDF"],
              ["csv", "CSV"],
            ] as const
          ).map(([fmt, label]) => (
            <button
              key={fmt}
              type="button"
              role="menuitem"
              disabled={busy}
              className="ax-exec-m-fab-item"
              onClick={() => {
                onExport(fmt);
                setOpen(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="ax-exec-m-fab-main"
        aria-expanded={open}
        aria-label={open ? "Close export menu" : "Export"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "✕" : "↓"}
        <span className="sr-only">Export</span>
      </button>
    </div>
  );
}

const MobileExportFab = memo(MobileExportFabInner);
export default MobileExportFab;
