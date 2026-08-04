/**
 * Virtualized searchable combobox for Executive Mobile V2.
 * Filters instantly; only visible rows are mounted (thousands of options OK).
 */

import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

type Props = {
  label: string;
  value: string;
  options?: string[];
  onChange: (v: string) => void;
};

const ROW_H = 48;
const OVERSCAN = 6;

function VirtualizedList({
  items,
  selected,
  onPick,
  anySelected,
}: {
  items: string[];
  selected: string;
  onPick: (v: string) => void;
  anySelected: boolean;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(280);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const measure = () => setViewportH(el.clientHeight || 280);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // +1 for "Any" row
  const total = items.length + 1;
  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const visible = Math.ceil(viewportH / ROW_H) + OVERSCAN * 2;
  const end = Math.min(total, start + visible);
  const offsetY = start * ROW_H;

  const rows: { key: string; label: string; value: string; active: boolean }[] =
    [];
  for (let i = start; i < end; i++) {
    if (i === 0) {
      rows.push({
        key: "__any__",
        label: "Any",
        value: "",
        active: anySelected,
      });
    } else {
      const opt = items[i - 1];
      rows.push({
        key: opt,
        label: opt,
        value: opt,
        active: opt === selected,
      });
    }
  }

  return (
    <div
      ref={scrollerRef}
      className="ax-exec-m-virt"
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      role="listbox"
    >
      <div style={{ height: total * ROW_H, position: "relative" }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {rows.map((r) => (
            <button
              key={r.key}
              type="button"
              role="option"
              aria-selected={r.active}
              className={`ax-exec-m-virt-row ${r.active ? "is-active" : ""}`}
              onClick={() => onPick(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function MobileSearchableSelectInner({
  label,
  value,
  options,
  onChange,
}: Props) {
  const list = options ?? [];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((opt) => opt.toLowerCase().includes(q));
  }, [list, query]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const el = rootRef.current;
      if (!el) return;
      if (e.target instanceof Node && !el.contains(e.target)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  const displayValue = value || "Any";

  return (
    <div ref={rootRef} className="ax-exec-m-select">
      <span className="ax-exec-m-select-label">{label}</span>
      {!open ? (
        <button
          type="button"
          className="ax-exec-m-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={false}
          aria-label={`${label}: ${displayValue}`}
          onClick={() => {
            setOpen(true);
            setQuery("");
          }}
        >
          <span className={value ? "text-slate-100" : "text-slate-500"}>
            {displayValue}
          </span>
          <span aria-hidden className="text-slate-500">
            ▾
          </span>
        </button>
      ) : (
        <>
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            placeholder={`Search ${label.toLowerCase()}…`}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-expanded
            role="combobox"
            className="ax-exec-m-select-input"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered.length === 1) {
                e.preventDefault();
                onChange(filtered[0]);
                close();
              }
            }}
          />
          <div id={listboxId} className="ax-exec-m-select-panel">
            <VirtualizedList
              items={filtered}
              selected={value}
              anySelected={!value}
              onPick={(v) => {
                onChange(v);
                close();
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

const MobileSearchableSelect = memo(MobileSearchableSelectInner);
export default MobileSearchableSelect;
