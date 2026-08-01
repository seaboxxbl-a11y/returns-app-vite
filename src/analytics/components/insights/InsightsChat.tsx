import type { InsightsResponse } from "../../models/insights/InsightsResponse";
import type { Suggestion } from "../../models/insights/Suggestion";
import type { Conversation } from "../../models/insights/Conversation";
import InsightsChart from "./InsightsChart";
import InsightsConversation from "./InsightsConversation";
import InsightsEmpty from "./InsightsEmpty";
import InsightsError from "./InsightsError";
import InsightsInput from "./InsightsInput";
import InsightsLoading from "./InsightsLoading";
import InsightsResultTable from "./InsightsResultTable";
import InsightsSuggestions from "./InsightsSuggestions";
import InsightsSummary from "./InsightsSummary";

type Props = {
  question: string;
  loading: boolean;
  error: string | null;
  response: InsightsResponse | null;
  conversation: Conversation;
  followUps: Suggestion[];
  onQuestionChange: (value: string) => void;
  onAsk: (text?: string) => void;
};

export default function InsightsChat({
  question,
  loading,
  error,
  response,
  conversation,
  followUps,
  onQuestionChange,
  onAsk,
}: Props) {
  return (
    <div className="space-y-4">
      <InsightsInput
        value={question}
        loading={loading}
        onChange={onQuestionChange}
        onSubmit={() => onAsk()}
      />

      <InsightsSuggestions
        suggestions={followUps}
        onSelect={(q) => {
          onQuestionChange(q);
          void onAsk(q);
        }}
      />

      <InsightsConversation conversation={conversation} />

      {error ? <InsightsError message={error} /> : null}
      {loading && !response ? <InsightsLoading /> : null}
      {!loading && !response && !error ? (
        <InsightsEmpty
          onPickExample={(q) => {
            onQuestionChange(q);
            void onAsk(q);
          }}
        />
      ) : null}

      {response ? (
        <>
          {loading ? <InsightsLoading message="Refreshing…" /> : null}
          <InsightsSummary
            response={response}
            onCardClick={(q) => {
              onQuestionChange(q);
              void onAsk(q);
            }}
          />
          <div className="grid gap-4 xl:grid-cols-2">
            <InsightsChart response={response} />
            <div className="ax-exec-card space-y-2 text-xs text-slate-400">
              <h3 className="text-sm font-semibold text-slate-100">Query preview</h3>
              <p>Built for runAnalyticsQuery() — no local math / no V-R classification.</p>
              <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950/70 p-3 text-[11px] text-slate-300">
                {JSON.stringify(response.analyticsQuery, null, 2)}
              </pre>
            </div>
          </div>
          <InsightsResultTable response={response} />
        </>
      ) : null}
    </div>
  );
}
