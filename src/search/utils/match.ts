/**
 * Search matching helpers (Sprint A11).
 * Partial / starts-with / contains / multi-keyword / case-insensitive.
 */

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function tokenize(query: string): string[] {
  return normalizeSearchText(query)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Score a candidate against a query.
 * Higher is better. 0 = no match.
 */
export function scoreMatch(
  query: string,
  fields: Array<string | null | undefined>
): number {
  const q = normalizeSearchText(query);
  if (!q) return 0;
  const tokens = tokenize(query);
  const haystack = fields
    .filter(Boolean)
    .map((f) => normalizeSearchText(String(f)))
    .join(" | ");

  if (!haystack) return 0;

  let score = 0;

  // Full phrase contains
  if (haystack.includes(q)) score += 40;

  for (const token of tokens) {
    let tokenHit = false;
    for (const field of fields) {
      if (!field) continue;
      const f = normalizeSearchText(field);
      if (f === token) {
        score += 50;
        tokenHit = true;
      } else if (f.startsWith(token)) {
        score += 30;
        tokenHit = true;
      } else if (f.includes(token)) {
        score += 15;
        tokenHit = true;
      }
    }
    if (!tokenHit) return 0; // all keywords required
  }

  return score;
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
