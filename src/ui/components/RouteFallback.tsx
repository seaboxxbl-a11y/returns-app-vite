/**
 * Route lazy-load fallback (Sprint D1 — visual only).
 */

export default function RouteFallback({
  label = "Loading Seaboxx…",
}: {
  label?: string;
}) {
  return (
    <div className="sbx-fallback" role="status" aria-live="polite">
      <div className="sbx-spinner" aria-hidden />
      <p>{label}</p>
    </div>
  );
}
