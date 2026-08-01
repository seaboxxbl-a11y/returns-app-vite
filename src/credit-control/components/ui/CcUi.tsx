/**
 * Shared Credit Control UI polish (Sprint 14) — presentation only.
 */

import type { CSSProperties, ReactNode } from "react";
import "../../credit-control.css";

export function CcPageShell({
  children,
  wide,
  className = "",
}: {
  children: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div className={`cc-page ${className}`}>
      <div className={`cc-page-inner ${wide ? "max-w-[1600px]" : "max-w-7xl"}`}>
        {children}
      </div>
    </div>
  );
}

export function CcCard({
  children,
  className = "",
  staticHover,
}: {
  children: ReactNode;
  className?: string;
  staticHover?: boolean;
}) {
  return (
    <section
      className={`cc-card ${staticHover ? "cc-card-static" : ""} ${className}`}
    >
      {children}
    </section>
  );
}

export function CcSkeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`cc-skeleton ${className}`} style={style} aria-hidden />
  );
}

export function CcCardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div
      className="cc-card cc-card-static"
      aria-busy="true"
      aria-label="Loading"
    >
      <CcSkeleton className="h-5 w-40" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <CcSkeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function CcTableSkeleton({
  rows = 6,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div
      className="cc-card cc-card-static"
      aria-busy="true"
      aria-label="Loading table"
    >
      <CcSkeleton className="mb-4 h-5 w-48" />
      <div className="space-y-2">
        <div className="flex gap-2">
          {Array.from({ length: cols }).map((_, i) => (
            <CcSkeleton key={i} className="h-8 flex-1" />
          ))}
        </div>
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex gap-2">
            {Array.from({ length: cols }).map((_, c) => (
              <CcSkeleton key={c} className="h-9 flex-1" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CcChartSkeleton() {
  return (
    <div
      className="cc-card cc-card-static"
      aria-busy="true"
      aria-label="Loading chart"
    >
      <CcSkeleton className="mb-4 h-5 w-56" />
      <CcSkeleton className="h-64 w-full" />
    </div>
  );
}

export function CcEmptyState({
  icon = "📭",
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 bg-white px-6 py-12 text-center cc-fade-in"
      role="status"
    >
      <span className="text-3xl" aria-hidden>
        {icon}
      </span>
      <h3 className="mt-3 text-base font-semibold text-gray-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-gray-500">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="cc-btn mt-4 bg-blue-600 text-white hover:bg-blue-700"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function CcErrorCard({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  const friendly = friendlyError(message);
  return (
    <div
      className="cc-card cc-card-static border-red-100 cc-fade-in"
      role="alert"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-red-800">{title}</h3>
          <p className="mt-1 text-sm text-red-700">{friendly}</p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="cc-btn shrink-0 bg-red-600 text-white hover:bg-red-700"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

function friendlyError(raw: string): string {
  const m = (raw || "").toLowerCase();
  if (m.includes("permission") || m.includes("insufficient")) {
    return "Permission denied. You may not have access to this data.";
  }
  if (
    m.includes("network") ||
    m.includes("offline") ||
    m.includes("failed to fetch")
  ) {
    return "Unable to connect. Check your network and try again.";
  }
  if (m.includes("not found")) {
    return "Unable to load this customer or resource.";
  }
  if (!raw.trim()) return "An unexpected error occurred.";
  return raw.length > 180 ? `${raw.slice(0, 180)}…` : raw;
}

/** Highlight query matches in plain text. */
export function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qi = lower.indexOf(q.toLowerCase());
  if (qi < 0) return text;
  return (
    <>
      {text.slice(0, qi)}
      <mark className="cc-mark">{text.slice(qi, qi + q.length)}</mark>
      {text.slice(qi + q.length)}
    </>
  );
}
