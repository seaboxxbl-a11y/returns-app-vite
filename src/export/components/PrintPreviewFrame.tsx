/**
 * Optional print HTML preview host (Sprint A10).
 */

type Props = {
  html: string;
  title?: string;
  className?: string;
};

export default function PrintPreviewFrame({ html, title, className }: Props) {
  return (
    <iframe
      title={title ?? "Print preview"}
      className={className}
      style={{ width: "100%", minHeight: 480, border: "1px solid #cbd5e1", borderRadius: 8 }}
      srcDoc={html}
    />
  );
}
