import { useEffect, useRef } from "react";

type Props = {
  value: string;
  loading?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onArrowDown: () => void;
  onArrowUp: () => void;
  onEscape: () => void;
};

export default function SearchBar({
  value,
  loading,
  onChange,
  onSubmit,
  onArrowDown,
  onArrowUp,
  onEscape,
}: Props) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  return (
    <div className="flex items-center gap-2 border-b border-slate-700/40 px-1">
      <span className="pl-3 text-cyan-400/80" aria-hidden>
        ⌕
      </span>
      <input
        ref={ref}
        className="sx-search-input"
        placeholder="Search anything or type a command… (Ctrl+K)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            onArrowDown();
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            onArrowUp();
          } else if (e.key === "Enter") {
            e.preventDefault();
            onSubmit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onEscape();
          }
        }}
      />
      {loading ? <span className="pr-3 text-xs text-slate-500">…</span> : null}
    </div>
  );
}
