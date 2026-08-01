import {
  REPORT_GROUPS,
  type ReportGroupId,
} from "../../models/reports/ReportGroup";

type Props = {
  selected: ReportGroupId[];
  onChange: (next: ReportGroupId[]) => void;
};

export default function ReportGroupSelector({ selected, onChange }: Props) {
  const toggle = (id: ReportGroupId) => {
    onChange(
      selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
    );
  };

  return (
    <div>
      <span className="ax-rpt-label">Grouping</span>
      <div className="flex flex-wrap gap-1.5">
        {REPORT_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`ax-rpt-chip ${selected.includes(g.id) ? "is-on" : ""}`}
            onClick={() => toggle(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
    </div>
  );
}
