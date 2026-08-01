type Props = {
  durationMs?: number;
  cacheHit?: boolean;
  creditNotesApplied?: boolean;
  exportReady?: boolean;
};

export default function ReportFooter({
  durationMs,
  cacheHit,
  creditNotesApplied,
  exportReady,
}: Props) {
  return (
    <footer className="mt-4 border-t border-slate-700/60 pt-3 text-[11px] text-slate-500">
      <p>
        Confidential · Seaboxx Analytics Report Builder · Data via runAnalyticsQuery()
        {durationMs != null ? ` · ${durationMs}ms` : ""}
        {cacheHit ? " · cache hit" : ""}
        {creditNotesApplied ? " · credit notes applied by engine" : ""}
        {exportReady ? " · export model prepared" : ""}
      </p>
    </footer>
  );
}
