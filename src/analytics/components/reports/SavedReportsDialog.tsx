import { useEffect, useState } from "react";

type Props = {
  open: boolean;
  defaultName: string;
  mode?: "save" | "rename";
  onClose: () => void;
  onConfirm: (name: string) => void;
};

export default function SavedReportsDialog({
  open,
  defaultName,
  mode = "save",
  onClose,
  onConfirm,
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
          <h2 className="text-lg font-semibold text-slate-50">
            {mode === "rename" ? "Rename report" : "Save report"}
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Store the full definition so you can reload filters and layout instantly.
          </p>
        </div>
        <div>
          <span className="ax-rpt-label">Name</span>
          <input
            className="ax-rpt-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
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
              onConfirm(name.trim());
              onClose();
            }}
          >
            {mode === "rename" ? "Rename" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
