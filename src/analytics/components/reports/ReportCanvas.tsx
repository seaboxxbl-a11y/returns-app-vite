import type { ReportResult } from "../../models/reports/ReportResult";
import EmptyReport from "./EmptyReport";
import ReportLoading from "./ReportLoading";
import ReportPreview from "./ReportPreview";

type Props = {
  loading: boolean;
  data: ReportResult | null;
  page: number;
  onPageChange: (page: number) => void;
  exportReady?: boolean;
  onLoadTemplate?: () => void;
};

export default function ReportCanvas({
  loading,
  data,
  page,
  onPageChange,
  exportReady,
  onLoadTemplate,
}: Props) {
  if (loading && !data) return <ReportLoading />;
  if (!data) return <EmptyReport onLoadTemplate={onLoadTemplate} />;

  return (
    <div className="ax-rpt-canvas">
      {loading ? <ReportLoading message="Refreshing report…" /> : null}
      <ReportPreview
        data={data}
        page={page}
        pageSize={data.definition.layout.pageSize}
        showHeader={data.definition.layout.showHeader}
        showFooter={data.definition.layout.showFooter}
        showKpis={data.definition.layout.showSummaryKpis}
        showTotals={data.definition.layout.showTotals}
        density={data.definition.layout.density}
        onPageChange={onPageChange}
        exportReady={exportReady}
      />
    </div>
  );
}
