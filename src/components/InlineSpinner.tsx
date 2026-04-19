/** Tiny CSS-only spinner for inline use in buttons (Tailwind `animate-spin`). */
export default function InlineSpinner({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`}
      aria-hidden
    />
  );
}
