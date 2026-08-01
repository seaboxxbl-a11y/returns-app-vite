/**
 * Executive empty state (Sprint A6).
 */

type Props = { onImport?: () => void };

export default function ExecutiveEmpty({ onImport }: Props) {
  return (
    <div className="ax-exec-card ax-exec-fade flex flex-col items-center px-6 py-16 text-center">
      <div className="text-4xl opacity-80" aria-hidden>
        ◇
      </div>
      <h2 className="mt-4 text-lg font-semibold text-slate-100">
        No Analytics data yet
      </h2>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        Import Journal de Vente or other approved files to populate the Executive
        Dashboard. Demo data may appear until your first import.
      </p>
      {onImport && (
        <button type="button" onClick={onImport} className="ax-exec-btn mt-6">
          Open Import Centre
        </button>
      )}
    </div>
  );
}
