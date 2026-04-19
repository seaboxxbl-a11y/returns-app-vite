import { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase/firebaseConfig";
import InlineSpinner from "./InlineSpinner";
import { uploadClientDocumentPdf } from "../utils/uploadClientDocumentPdf";
import {
  buildPaymentReceiptPdfBlob,
  buildReturnReceiptPdfBlob,
  hasStoredPdfLink,
} from "../utils/clientDocumentPdfBuilders";

type CollectionName = "payments" | "returns";

type Props = {
  docId: string;
  collection: CollectionName;
  docData: any;
  usersList: any[];
};

function callableMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const o = err as { message?: string; code?: string; details?: unknown };
    if (typeof o.message === "string" && o.message) {
      return o.message;
    }
    if (o.details != null && typeof o.details === "object" && "message" in o.details) {
      const m = (o.details as { message?: string }).message;
      if (typeof m === "string" && m) return m;
    }
  }
  return "Send failed. Try again.";
}

export default function SendDocumentToClientRow({
  docId,
  collection,
  docData,
  usersList,
}: Props) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [phase, setPhase] = useState<"idle" | "preparing" | "sending">("idle");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const send = () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage("Enter an email address.");
      setSuccessMessage(null);
      return;
    }
    setSending(true);
    setPhase("idle");
    setSuccessMessage(null);
    setErrorMessage(null);

    const fn = httpsCallable(functions, "sendDocumentToClient");

    void (async () => {
      try {
        if (docId.startsWith("offline-")) {
          setErrorMessage("Cannot send while this document is only saved offline.");
          return;
        }

        if (!hasStoredPdfLink(docData)) {
          setPhase("preparing");
          const blob =
            collection === "payments"
              ? await buildPaymentReceiptPdfBlob(docData, usersList)
              : await buildReturnReceiptPdfBlob(docData, usersList);
          await uploadClientDocumentPdf(collection, docId, blob);
        }

        setPhase("sending");
        await fn({ docId, email: trimmed, collection });
        setSuccessMessage("Email sent successfully.");
        setErrorMessage(null);
        setEmail("");
      } catch (err: unknown) {
        setSuccessMessage(null);
        setErrorMessage(callableMessage(err));
      } finally {
        setSending(false);
        setPhase("idle");
      }
    })();
  };

  const statusLine =
    phase === "preparing"
      ? "Preparing PDF and uploading…"
      : phase === "sending" || sending
        ? "Sending email…"
        : null;

  return (
    <div className="mt-3 rounded-md border border-slate-200 bg-slate-50/80 p-3 space-y-2">
      <p className="text-xs font-medium text-slate-700">Send to client (email)</p>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <input
          type="email"
          placeholder="client@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 min-w-0 rounded-md border border-slate-300 px-2 py-1.5 text-sm bg-white"
          disabled={sending}
          autoComplete="email"
          aria-busy={sending}
          aria-invalid={!!errorMessage}
        />
        <button
          type="button"
          onClick={send}
          disabled={sending}
          className="inline-flex items-center justify-center gap-2 shrink-0 rounded-md bg-slate-800 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          {sending ? (
            <>
              <InlineSpinner className="border-white border-t-transparent" />
              <span>Sending…</span>
            </>
          ) : (
            "Send to Client"
          )}
        </button>
      </div>
      {sending && statusLine && (
        <p className="text-xs text-slate-600" role="status" aria-live="polite">
          {statusLine}
        </p>
      )}
      {successMessage && !sending && (
        <p className="text-xs font-medium text-emerald-700" role="status" aria-live="polite">
          {successMessage}
        </p>
      )}
      {errorMessage && !sending && (
        <p className="text-xs font-medium text-red-700" role="alert" aria-live="assertive">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
