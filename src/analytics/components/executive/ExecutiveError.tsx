/**
 * Executive error state (Sprint A6).
 */

type Props = { message: string; onRetry?: () => void };

export default function ExecutiveError({ message, onRetry }: Props) {
  return (
    <div className="ax-exec-card ax-exec-fade border border-rose-500/30" role="alert">
      <h2 className="text-base font-semibold text-rose-300">
        Unable to load Executive Dashboard
      </h2>
      <p className="mt-2 text-sm text-rose-200/80">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ax-exec-btn mt-4">
          Try Again
        </button>
      )}
    </div>
  );
}
