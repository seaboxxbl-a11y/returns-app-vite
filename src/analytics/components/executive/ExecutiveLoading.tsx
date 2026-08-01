/**
 * Executive loading skeleton (Sprint A6).
 */

export default function ExecutiveLoading() {
  return (
    <div className="ax-exec-fade space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="ax-exec-card h-28 ax-exec-shimmer" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ax-exec-card h-72 ax-exec-shimmer" />
        <div className="ax-exec-card h-72 ax-exec-shimmer" />
      </div>
      <div className="ax-exec-card h-64 ax-exec-shimmer" />
    </div>
  );
}
