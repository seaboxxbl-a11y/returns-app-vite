import type { Customer360ListItem } from "../models/Customer360Types";
import { formatMoney } from "../utils/format";

type Props = {
  customers: Customer360ListItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export default function CustomerPicker({
  customers,
  selectedId,
  onSelect,
}: Props) {
  return (
    <div className="c360-card space-y-2">
      <h3 className="text-sm font-semibold text-slate-100">Customers</h3>
      <ul className="space-y-1.5">
        {customers.map((c) => (
          <li key={c.customerId}>
            <button
              type="button"
              className={`w-full rounded-lg border px-2.5 py-2 text-left ${
                selectedId === c.customerId
                  ? "border-cyan-500/50 bg-cyan-500/10"
                  : "border-slate-700/60 bg-slate-950/40 hover:border-cyan-500/30"
              }`}
              onClick={() => onSelect(c.customerId)}
            >
              <p className="text-sm text-slate-100">{c.customerName}</p>
              <p className="text-[11px] text-slate-500">
                {c.customerCode} · {formatMoney(c.outstandingBalance)} ·{" "}
                {c.accountStatus}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
