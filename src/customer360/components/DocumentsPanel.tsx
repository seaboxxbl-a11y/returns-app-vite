import { useNavigate } from "react-router-dom";
import type { CustomerDocumentRow } from "../models/Customer360Types";
import { formatDate } from "../utils/format";

type Props = { documents: CustomerDocumentRow[] };

export default function DocumentsPanel({ documents }: Props) {
  const nav = useNavigate();

  return (
    <div className="c360-card">
      <h3 className="mb-3 text-sm font-semibold text-slate-100">Documents</h3>
      <ul className="space-y-2">
        {documents.map((d) => (
          <li
            key={d.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/50 px-3 py-2 text-sm"
          >
            <div>
              <p className="text-slate-100">{d.name}</p>
              <p className="text-[11px] text-slate-500">
                {d.kind} · {formatDate(d.date)}
              </p>
            </div>
            {d.href ? (
              <button
                type="button"
                className="c360-btn-ghost"
                onClick={() => nav(d.href!)}
              >
                Open
              </button>
            ) : (
              <span className="text-[11px] text-slate-600">On file</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
