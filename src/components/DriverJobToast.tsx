import { useEffect, useState } from "react";

type Props = {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
};

export default function DriverJobToast({
  message,
  onDismiss,
  durationMs = 6000,
}: Props) {
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(t);
  }, [message, onDismiss, durationMs]);

  if (!message) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 z-[200] flex max-w-md -translate-x-1/2 items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-600 px-4 py-3 text-sm font-medium text-white shadow-lg"
      role="status"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="shrink-0 rounded bg-white/20 px-2 py-0.5 text-xs hover:bg-white/30"
      >
        Dismiss
      </button>
    </div>
  );
}
