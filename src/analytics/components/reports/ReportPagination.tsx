type Props = {
  page: number;
  pageSize: number;
  totalRows: number;
  onChange: (page: number) => void;
};

export default function ReportPagination({
  page,
  pageSize,
  totalRows,
  onChange,
}: Props) {
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(page, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
      <p>
        Page {safePage} of {totalPages} · {totalRows} rows
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="ax-exec-btn-ghost"
          disabled={safePage <= 1}
          onClick={() => onChange(safePage - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="ax-exec-btn-ghost"
          disabled={safePage >= totalPages}
          onClick={() => onChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
