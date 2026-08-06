/**
 * Page-level export + print actions for Analytics workspace pages.
 */

type Props = {
  onExport?: (format: "pdf" | "excel" | "csv" | "png") => void;
  exportBusy?: boolean;
  disabled?: boolean;
  showPng?: boolean;
  className?: string;
};

export default function AnalyticsPageActions({
  onExport,
  exportBusy = false,
  disabled = false,
  showPng = false,
  className = "",
}: Props) {
  const busy = exportBusy || disabled;

  const printPage = () => {
    window.print();
  };

  return (
    <div
      className={`ax-page-actions ${className}`.trim()}
      role="toolbar"
      aria-label="Export and print"
    >
      {onExport && (
        <>
          <button
            type="button"
            className="ax-exec-btn-ghost ax-no-print"
            disabled={busy}
            onClick={() => onExport("excel")}
          >
            Excel
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost ax-no-print"
            disabled={busy}
            onClick={() => onExport("pdf")}
          >
            PDF
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost ax-no-print"
            disabled={busy}
            onClick={() => onExport("csv")}
          >
            CSV
          </button>
          {showPng && (
            <button
              type="button"
              className="ax-exec-btn-ghost ax-no-print"
              disabled={busy}
              onClick={() => onExport("png")}
            >
              PNG
            </button>
          )}
        </>
      )}
      <button
        type="button"
        className="ax-exec-btn-ghost ax-no-print"
        onClick={printPage}
        aria-label="Print page"
      >
        Print
      </button>
    </div>
  );
}
