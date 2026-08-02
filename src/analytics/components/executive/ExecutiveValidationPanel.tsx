/**
 * Developer validation panel — debug only.
 * Enabled when import.meta.env.DEV and localStorage.ax_validation === "1"
 * (or ?ax_validation=1 once). Disabled in production builds.
 */

import type { ValidationSnapshot } from "../../services/query/calculationEngine";

export function isAnalyticsValidationEnabled(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get("ax_validation") === "1") {
      window.localStorage.setItem("ax_validation", "1");
      return true;
    }
    if (params.get("ax_validation") === "0") {
      window.localStorage.removeItem("ax_validation");
      return false;
    }
    return window.localStorage.getItem("ax_validation") === "1";
  } catch {
    return false;
  }
}

type Props = {
  validation: ValidationSnapshot;
};

export default function ExecutiveValidationPanel({ validation }: Props) {
  if (!isAnalyticsValidationEnabled()) return null;

  const rows: [string, string | number][] = [
    ["Filtered transactions", validation.filteredTransactionCount],
    ["Revenue HT", fmt(validation.revenue)],
    ["Credit Notes", fmt(validation.creditNotes)],
    ["Net Revenue", fmt(validation.netRevenue)],
    ["Margin", fmt(validation.margin)],
    ["Margin %", `${validation.marginPercent.toFixed(2)}%`],
    ["Quantity", fmt(validation.quantity)],
    ["Tickets", validation.tickets],
    ["Customers", validation.clients],
    ["Average Basket", fmt(validation.averageTicket)],
  ];

  return (
    <section
      className="ax-exec-card"
      style={{
        borderColor: "#b45309",
        background: "rgba(120, 53, 15, 0.25)",
      }}
    >
      <h3 className="text-sm font-semibold text-amber-200">
        Validation Mode (dev only)
      </h3>
      <p className="mt-1 text-xs text-amber-100/70">
        Totals from the same filtered transaction dataset used by every KPI,
        chart and table. Disable with ?ax_validation=0
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs md:grid-cols-5">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-md bg-slate-950/40 px-2 py-1.5">
            <dt className="text-slate-400">{label}</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-amber-50">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function fmt(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
