import type { Conversation } from "../../models/insights/Conversation";

type Props = {
  conversation: Conversation;
};

export default function InsightsConversation({ conversation }: Props) {
  if (!conversation.messages.length) return null;

  return (
    <div className="ax-exec-card space-y-3">
      <h3 className="text-sm font-semibold text-slate-100">Conversation</h3>
      <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
        {conversation.messages.slice(-12).map((m) => (
          <div
            key={m.id}
            className={
              m.role === "user" ? "ax-ins-bubble-user" : "ax-ins-bubble-assistant"
            }
          >
            {m.text}
          </div>
        ))}
      </div>
    </div>
  );
}
