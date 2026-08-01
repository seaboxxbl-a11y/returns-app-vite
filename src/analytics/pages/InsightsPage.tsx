/**
 * Seaboxx Insights — Business Intelligence Assistant (Sprint A9).
 * Natural language → AnalyticsQuery → runAnalyticsQuery() only.
 */

import { useNavigate } from "react-router-dom";
import InsightsChat from "../components/insights/InsightsChat";
import InsightsExamples from "../components/insights/InsightsExamples";
import InsightsHistory from "../components/insights/InsightsHistory";
import InsightsToolbar from "../components/insights/InsightsToolbar";
import "../components/insights/insights.css";
import "../components/executive/executive.css";
import { useInsights } from "../hooks/useInsights";
import { useInsightsHistory } from "../hooks/useInsightsHistory";

export default function InsightsPage() {
  const nav = useNavigate();
  const insights = useInsights();
  const history = useInsightsHistory();

  const runQuestion = async (text?: string) => {
    await insights.ask(text);
    history.refresh();
  };

  return (
    <div className="ax-exec ax-ins">
      <div className="ax-exec-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Analytics
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
              Seaboxx Insights
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Business intelligence assistant — questions become Query Engine requests.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="ax-exec-btn-ghost"
              onClick={() => nav("/analytics/executive")}
            >
              Executive
            </button>
            <button
              type="button"
              className="ax-exec-btn-ghost"
              onClick={() => nav("/analytics/comparison-studio")}
            >
              Comparison
            </button>
            <button
              type="button"
              className="ax-exec-btn-ghost"
              onClick={() => nav("/analytics/reports")}
            >
              Reports
            </button>
            <InsightsToolbar
              loading={insights.loading}
              usingDemoData={insights.response?.usingDemoData}
              exportReady={Boolean(insights.response?.exportModel)}
              onReset={() => {
                insights.reset();
                history.refresh();
              }}
              onAsk={() => void runQuestion()}
            />
          </div>
        </header>

        <div className="ax-ins-layout">
          <aside className="space-y-4">
            <InsightsExamples
              examples={insights.suggestions}
              onSelect={(q) => void runQuestion(q)}
            />
            <InsightsHistory
              entries={history.entries}
              onSelect={(q) => void runQuestion(q)}
              onClear={() => {
                history.clear();
              }}
            />
          </aside>

          <InsightsChat
            question={insights.question}
            loading={insights.loading}
            error={insights.error}
            response={insights.response}
            conversation={insights.conversation}
            followUps={insights.followUps}
            onQuestionChange={insights.setQuestion}
            onAsk={(text) => void runQuestion(text)}
          />
        </div>
      </div>
    </div>
  );
}
