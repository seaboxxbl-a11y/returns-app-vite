/**
 * Skeleton loaders — smooth placeholders, no layout jump.
 */

type Props = {
  variant?: "kpi" | "chart" | "table" | "slideover" | "page";
  count?: number;
};

export default function AnalyticsSkeleton({
  variant = "page",
  count = 1,
}: Props) {
  if (variant === "kpi") {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="ax-exec-card h-28 ax-exec-shimmer" aria-hidden />
        ))}
      </div>
    );
  }

  if (variant === "chart") {
    return (
      <div className="ax-exec-card h-72 ax-exec-shimmer" aria-hidden />
    );
  }

  if (variant === "table") {
    return (
      <div className="ax-exec-card space-y-2" aria-hidden>
        <div className="h-8 w-48 ax-exec-shimmer rounded" />
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="h-10 ax-exec-shimmer rounded" />
        ))}
      </div>
    );
  }

  if (variant === "slideover") {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-20 ax-exec-shimmer rounded-lg" />
        <div className="h-44 ax-exec-shimmer rounded-lg" />
        <div className="h-32 ax-exec-shimmer rounded-lg" />
      </div>
    );
  }

  return (
    <div className="ax-exec-fade space-y-6" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="ax-exec-card h-28 ax-exec-shimmer" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ax-exec-card h-72 ax-exec-shimmer" />
        <div className="ax-exec-card h-72 ax-exec-shimmer" />
      </div>
    </div>
  );
}
