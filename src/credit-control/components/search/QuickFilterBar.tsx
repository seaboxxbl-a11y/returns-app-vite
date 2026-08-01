/**
 * Quick filter chips (Sprint 13).
 */

export type QuickFilterId =
  | "all"
  | "outstanding"
  | "critical"
  | "reminderToday"
  | "brokenPromise"
  | "promiseToday"
  | "pending"
  | "favourite"
  | "recent";

const CHIPS: Array<{ id: QuickFilterId; label: string }> = [
  { id: "all", label: "All" },
  { id: "outstanding", label: "Outstanding" },
  { id: "critical", label: "Critical" },
  { id: "reminderToday", label: "Reminder Today" },
  { id: "brokenPromise", label: "Broken Promise" },
  { id: "promiseToday", label: "Promise Today" },
  { id: "pending", label: "Pending" },
  { id: "favourite", label: "Favourite" },
  { id: "recent", label: "Recent" },
];

export default function QuickFilterBar({
  value,
  onChange,
}: {
  value: QuickFilterId;
  onChange: (id: QuickFilterId) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {CHIPS.map((c) => {
        const active = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              active
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
