type ComingSoonSectionProps = {
  title: string;
};

/**
 * Placeholder panel for future Credit Control sprints.
 */
export default function ComingSoonSection({ title }: ComingSoonSectionProps) {
  return (
    <section className="rounded-xl border border-dashed border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      <p className="mt-2 text-sm text-gray-500">Coming in next sprint</p>
    </section>
  );
}
