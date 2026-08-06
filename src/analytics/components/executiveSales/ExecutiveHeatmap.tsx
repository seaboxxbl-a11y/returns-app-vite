import type { ExecutiveSalesIntelligenceBundle } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

export default function ExecutiveHeatmap({
  heatmap,
}: {
  heatmap: ExecutiveSalesIntelligenceBundle["heatmap"];
}) {
  const { customers, monthLabels, cells } = heatmap;
  if (!customers.length) {
    return <p className="text-sm text-slate-400">Not enough data for heatmap.</p>;
  }

  const cellMap = new Map<string, (typeof cells)[0]>();
  for (const c of cells) {
    cellMap.set(`${c.key}|${c.month}`, c);
  }

  const customerKeys = [...new Set(cells.map((c) => c.key))];

  return (
    <div className="ax-esi-heatmap-wrap">
      <table className="ax-esi-heatmap">
        <thead>
          <tr>
            <th>Customer</th>
            {monthLabels.map((m) => (
              <th key={m}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {customerKeys.map((ck) => {
            const label = cells.find((c) => c.key === ck)?.customer ?? ck;
            return (
              <tr key={ck}>
                <td title={label}>{label}</td>
                {heatmap.months.map((month) => {
                  const cell = cellMap.get(`${ck}|${month}`);
                  const tone = cell?.tone ?? "flat";
                  return (
                    <td
                      key={month}
                      className={`ax-esi-heat--${tone}`}
                      title={
                        cell
                          ? formatAnalyticsValue(cell.revenue, "currency")
                          : "—"
                      }
                    >
                      {cell && cell.revenue > 0
                        ? cell.revenue >= 1000
                          ? `${Math.round(cell.revenue / 1000)}k`
                          : Math.round(cell.revenue)
                        : "·"}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
