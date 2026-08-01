/**
 * Shared Coming Soon shell — Analytics placeholders (Sprint A1).
 * Presentation only. No data fetching.
 */

type ComingSoonProps = {
  title: string;
  description?: string;
};

export default function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-3xl">
        <div className="rounded-xl border border-gray-100 bg-white p-10 text-center shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            Seaboxx Analytics
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">{title}</h1>
          {description ? (
            <p className="mt-2 text-sm text-gray-500">{description}</p>
          ) : null}
          <p className="mt-8 text-lg font-semibold tracking-wide text-blue-700">
            COMING SOON
          </p>
          <p className="mt-2 text-sm text-gray-400">
            Foundation sprint — no analytics data yet.
          </p>
        </div>
      </div>
    </div>
  );
}
