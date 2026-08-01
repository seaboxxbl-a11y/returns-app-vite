/**
 * Live request preview (Sprint A7) — shows what will be sent to the engine.
 */

import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import { buildAnalyticsQueryFromComparison } from "../../services/comparison/comparisonRequestBuilder";

type Props = {
  request: ComparisonRequest;
};

export default function ComparisonPreview({ request }: Props) {
  const query = buildAnalyticsQueryFromComparison(request);

  return (
    <div className="ax-exec-card space-y-2">
      <h3 className="text-sm font-semibold text-slate-100">Query preview</h3>
      <p className="text-xs text-slate-400">
        Built for <code className="text-cyan-300">runAnalyticsQuery()</code> — no local math.
      </p>
      <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950/70 p-3 text-[11px] leading-relaxed text-slate-300">
        {JSON.stringify(query, null, 2)}
      </pre>
    </div>
  );
}
