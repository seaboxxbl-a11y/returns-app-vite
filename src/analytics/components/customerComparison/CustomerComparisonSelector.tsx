import type {
  CustomerComparisonMode,
  CustomerComparisonSelection,
} from "../../services/customer/customerComparisonTypes";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

type Props = {
  selection: CustomerComparisonSelection;
  customers: string[];
  customerTypes: string[];
  onChange: (next: CustomerComparisonSelection) => void;
  onCompare: () => void;
  loading?: boolean;
};

export default function CustomerComparisonSelector({
  selection,
  customers,
  customerTypes,
  onChange,
  onCompare,
  loading,
}: Props) {
  const analyticsLabels = useAnalyticsLabels();
  const l = analyticsLabels.customerComparison.selector;

  const compareOptions = customers.filter((c) => c !== selection.customerA);

  const toggleCustomer = (name: string) => {
    const set = new Set(selection.compareCustomers);
    if (set.has(name)) set.delete(name);
    else set.add(name);
    onChange({ ...selection, compareCustomers: [...set] });
  };

  return (
    <aside className="ax-cmp2-selector">
      <div className="ax-cmp2-field">
        <label htmlFor="cmp-customer-a">{l.customerA}</label>
        <select
          id="cmp-customer-a"
          value={selection.customerA}
          onChange={(e) =>
            onChange({
              ...selection,
              customerA: e.target.value,
              compareCustomers: selection.compareCustomers.filter(
                (c) => c !== e.target.value
              ),
            })
          }
        >
          <option value="">{l.pickCustomer}</option>
          {customers.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="ax-cmp2-field">
        <span className="mb-1 block text-xs text-slate-400">{l.compareWith}</span>
        <div className="ax-cmp2-mode">
          {(["customers", "segment"] as CustomerComparisonMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`ax-cust-segment-btn${
                selection.mode === mode ? " ax-cust-segment-btn--active" : ""
              }`}
              onClick={() => onChange({ ...selection, mode })}
            >
              {mode === "customers" ? l.modeCustomers : l.modeSegment}
            </button>
          ))}
        </div>
      </div>

      {selection.mode === "customers" ? (
        <div className="ax-cmp2-field">
          <label htmlFor="cmp-customers">{l.compareCustomers}</label>
          <select
            id="cmp-customers"
            multiple
            className="ax-cmp2-multi"
            value={selection.compareCustomers}
            onChange={(e) => {
              const chosen = [...e.target.selectedOptions].map((o) => o.value);
              onChange({ ...selection, compareCustomers: chosen });
            }}
          >
            {compareOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[10px] text-slate-500">{l.multiHint}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {selection.compareCustomers.map((c) => (
              <button
                key={c}
                type="button"
                className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-cyan-200"
                onClick={() => toggleCustomer(c)}
              >
                {c} ×
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="ax-cmp2-field">
          <label htmlFor="cmp-segment">{l.segment}</label>
          <select
            id="cmp-segment"
            value={selection.segmentType ?? ""}
            onChange={(e) =>
              onChange({
                ...selection,
                segmentType: e.target.value || null,
              })
            }
          >
            <option value="">{l.pickSegment}</option>
            {customerTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="button"
        className="ax-exec-btn min-h-11 w-full"
        disabled={
          loading ||
          !selection.customerA ||
          (selection.mode === "customers"
            ? selection.compareCustomers.length === 0
            : !selection.segmentType)
        }
        onClick={onCompare}
      >
        {loading ? l.comparing : l.compare}
      </button>
    </aside>
  );
}
