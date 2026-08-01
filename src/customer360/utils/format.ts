export function formatMoney(n: number, currency = "MUR"): string {
  return new Intl.NumberFormat("en-MU", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function statusTone(
  status: string
): "neutral" | "positive" | "negative" | "warning" {
  const s = status.toLowerCase();
  if (/(paid|delivered|closed|resolved|active|low)/.test(s)) return "positive";
  if (/(overdue|overlimit|failed|high|cancelled)/.test(s)) return "negative";
  if (/(pending|open|partial|hold|medium)/.test(s)) return "warning";
  return "neutral";
}
