import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase/firebaseConfig";
import InlineSpinner from "./InlineSpinner";
import { formatFirestoreDateTime } from "../utils/formatFirestoreDisplay";

type Props = { docId: string; docData: any };

function formatReportSent(t: unknown): string {
  return formatFirestoreDateTime(t, { empty: "" });
}

export default function ReturnSendReportRow({ docId, docData }: Props) {
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const sentLine = formatReportSent(docData?.reportSentAt);

  const send = () => {
    setSending(true);
    setMsg(null);
    setErr(null);
    const fn = httpsCallable(functions, "sendDocumentToClient");
    void fn({ docId, collection: "returns", internalReport: true })
      .then(() => setMsg("Report sent."))
      .catch((e: unknown) => {
        const m =
          e && typeof e === "object" && "message" in e
            ? String((e as { message: string }).message)
            : "Send failed.";
        setErr(m);
      })
      .finally(() => setSending(false));
  };

  return (
    <div className="mt-3 space-y-2 rounded-md border border-slate-200 bg-slate-50/80 p-3">
      <p className="text-xs font-medium text-slate-700">Warehouse report (internal)</p>
      <button
        type="button"
        onClick={send}
        disabled={sending}
        className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-800 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
      >
        {sending ? (
          <>
            <InlineSpinner className="border-white border-t-transparent" />
            Sending…
          </>
        ) : (
          "Send Report"
        )}
      </button>
      {sentLine ? (
        <p className="text-xs text-slate-600">Report sent on: {sentLine}</p>
      ) : null}
      {msg && !sending ? (
        <p className="text-xs font-medium text-emerald-700">{msg}</p>
      ) : null}
      {err && !sending ? (
        <p className="text-xs font-medium text-red-700">{err}</p>
      ) : null}
    </div>
  );
}
