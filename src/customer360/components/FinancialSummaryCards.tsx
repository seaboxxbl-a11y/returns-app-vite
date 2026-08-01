import type { CustomerFinancialKpis } from "../models/Customer360Types";
import { formatMoney } from "../utils/format";

type Props = { financial: CustomerFinancialKpis };

export default function FinancialSummaryCards({ financial }: Props) {
  const items = [
    { label: "Total Sales", value: formatMoney(financial.totalSales) },
    { label: "Outstanding", value: formatMoney(financial.outstanding) },
    { label: "Overdue", value: formatMoney(financial.overdue) },
    { label: "Payments Received", value: formatMoney(financial.paymentsReceived) },
    {
      label: "Avg Payment Delay",
      value: `${financial.averagePaymentDelayDays} days`,
    },
    {
      label: "Credit Utilization",
      value: `${financial.creditUtilizationPercent.toFixed(1)}%`,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((kpi) => (
        <div key={kpi.label} className="c360-kpi">
          <p className="text-[11px] uppercase tracking-wide text-slate-500">
            {kpi.label}
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-slate-50">
            {kpi.value}
          </p>
        </div>
      ))}
    </div>
  );
}
