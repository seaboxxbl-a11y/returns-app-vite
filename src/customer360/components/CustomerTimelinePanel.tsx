import { useMemo, useState } from "react";
import type { CustomerTimelineRow } from "../models/Customer360Types";
import { formatDate } from "../utils/format";

type Props = { timeline: CustomerTimelineRow[] };

export default function CustomerTimelinePanel({ timeline }: Props) {
  const [module, setModule] = useState("all");
  const [search, setSearch] = useState("");

  const modules = useMemo(
    () => Array.from(new Set(timeline.map((t) => t.module))),
    [timeline]
  );

  const rows = useMemo(() => {
    return timeline.filter((t) => {
      if (module !== "all" && t.module !== module) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${t.summary} ${t.action} ${t.user}`.toLowerCase().includes(q);
    });
  }, [timeline, module, search]);

  return (
    <div className="c360-card space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">
          Timeline <span className="text-xs font-normal text-slate-500">(Audit Trail)</span>
        </h3>
        <div className="flex gap-2">
          <select
            className="c360-input max-w-[140px]"
            value={module}
            onChange={(e) => setModule(e.target.value)}
          >
            <option value="all">All modules</option>
            {modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            className="c360-input max-w-[160px]"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {rows.map((t) => (
          <li key={t.id} className="border-l-2 border-cyan-500/40 pl-3">
            <p className="text-sm text-slate-100">{t.summary}</p>
            <p className="text-[11px] text-slate-500">
              {formatDate(t.timestamp)} · {t.module}/{t.action} · {t.user}
            </p>
          </li>
        ))}
        {!rows.length ? (
          <li className="text-sm text-slate-500">No timeline events.</li>
        ) : null}
      </ul>
    </div>
  );
}
