/**
 * Save / rename favourite dialog (Sprint A7).
 */

import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onSave: (name: string) => void;
};

export default function SavedComparisonDialog({
  open,
  defaultName,
  onClose,
  onSave,
}: Props) {
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    if (open) setName(defaultName);
  }, [open, defaultName]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="ax-exec-card w-full max-w-md space-y-4 shadow-2xl">
        <div>
          <h2 className="text-lg font-semibold text-slate-50">Save comparison</h2>
          <p className="mt-1 text-sm text-slate-400">
            Store as a favourite so you can reload filters instantly.
          </p>
        </div>
        <div>
          <span className="ax-cmp-label">Name</span>
          <input
            className="ax-cmp-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Top Champagne Customers"
            autoFocus
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="ax-exec-btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ax-exec-btn"
            onClick={() => {
              if (!name.trim()) return;
              onSave(name.trim());
              onClose();
            }}
          >
            Save favourite
          </button>
        </div>
      </div>
    </div>
  );
}
