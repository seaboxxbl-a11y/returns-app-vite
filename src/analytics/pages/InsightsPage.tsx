/**
 * Seaboxx Insights — Business Intelligence Assistant (Sprint A9).
 * Natural language → AnalyticsQuery → runAnalyticsQuery() only.
 */

import { useNavigate } from "react-router-dom";
import AnalyticsWorkspaceLayout from "../components/AnalyticsWorkspaceLayout";
import InsightsChat from "../components/insights/InsightsChat";
import InsightsExamples from "../components/insights/InsightsExamples";
import InsightsHistory from "../components/insights/InsightsHistory";
import InsightsToolbar from "../components/insights/InsightsToolbar";
import "../components/insights/insights.css";
import { useInsights } from "../hooks/useInsights";
import { useInsightsHistory } from "../hooks/useInsightsHistory";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";

export default function InsightsPage() {
  const analyticsLabels = useAnalyticsLabels();
  const nav = useNavigate();
  const insights = useInsights();
  const history = useInsightsHistory();

  const runQuestion = async (text?: string) => {
    await insights.ask(text);
    history.refresh();
  };

  return (
    <AnalyticsWorkspaceLayout
      title={analyticsLabels.pages.insights.title}
      subtitle={analyticsLabels.pages.insights.subtitle}
      className="ax-ins"
      toolbar={
        <>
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
        </>
      }
    >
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
    </AnalyticsWorkspaceLayout>
  );
}
