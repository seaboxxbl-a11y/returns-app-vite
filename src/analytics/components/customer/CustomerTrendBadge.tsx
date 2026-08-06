import type { TrendDirection } from "../../services/customer/customerIntelligenceTypes";

const LABELS: Record<TrendDirection, string> = {
  up: "Growing",
  stable: "Stable",
  down: "Declining",
};

const ARROWS: Record<TrendDirection, string> = {
  up: "↑",
  stable: "→",
  down: "↓",
};

export default function CustomerTrendBadge({
  trend,
}: {
  trend: TrendDirection;
}) {
  return (
    <span className={`ax-cust-trend ax-cust-trend--${trend}`}>
      <span aria-hidden>{ARROWS[trend]}</span>
      {LABELS[trend]}
    </span>
  );
}
