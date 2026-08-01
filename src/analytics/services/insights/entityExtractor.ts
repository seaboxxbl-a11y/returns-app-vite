/**
 * Entity extraction from natural-language questions (Sprint A9).
 */

import type {
  BusinessEntityKind,
  ExtractedEntity,
} from "../../models/insights/ExtractedEntity";

const KNOWN: { kind: BusinessEntityKind; patterns: RegExp[]; value?: string }[] = [
  {
    kind: "brand",
    patterns: [/\bmo[eë]t\b/i, /\bmoet\b/i],
    value: "Moët",
  },
  {
    kind: "brand",
    patterns: [/\bchampagne\b/i],
    value: "Champagne",
  },
  {
    kind: "brand",
    patterns: [/\bwhisky\b/i, /\bwhiskey\b/i],
    value: "Whisky",
  },
  {
    kind: "category",
    patterns: [/\bhotels?\b/i, /\bhoreca\b/i],
    value: "Hotels",
  },
  {
    kind: "customer",
    patterns: [/\bcustomers?\b/i, /\bclients?\b/i],
  },
  {
    kind: "supplier",
    patterns: [/\bsuppliers?\b/i],
  },
  {
    kind: "product",
    patterns: [/\bproducts?\b/i],
  },
  {
    kind: "salesperson",
    patterns: [/\bsalespersons?\b/i, /\bsales\s*reps?\b/i, /\breps?\b/i],
  },
  {
    kind: "warehouse",
    patterns: [/\bwarehouses?\b/i, /\bgoodlands\b/i],
    value: undefined,
  },
  {
    kind: "country",
    patterns: [/\bcountries\b/i, /\bcountry\b/i],
  },
  {
    kind: "region",
    patterns: [/\bregions?\b/i],
  },
  {
    kind: "invoice",
    patterns: [/\binvoices?\b/i],
  },
  {
    kind: "creditNote",
    patterns: [/\bcredit\s*notes?\b/i],
  },
  {
    kind: "payment",
    patterns: [/\bpayments?\b/i],
  },
  {
    kind: "stock",
    patterns: [/\bstock\b/i, /\binventory\b/i],
  },
  {
    kind: "brand",
    patterns: [/\bbrands?\b/i],
  },
  {
    kind: "category",
    patterns: [/\bcategor(?:y|ies)\b/i],
  },
];

const NAMED_PHRASE =
  /\b(?:for|of|from|by)\s+([A-Z][\w'&.\-]*(?:\s+[A-Z][\w'&.\-]*){0,3})\b/;

export function extractEntities(question: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  const seen = new Set<string>();

  for (const entry of KNOWN) {
    for (const pattern of entry.patterns) {
      const m = question.match(pattern);
      if (!m) continue;
      const value = entry.value ?? m[0];
      const key = `${entry.kind}:${value.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entities.push({
        kind: entry.kind,
        value,
        raw: m[0],
        confidence: entry.value ? 0.9 : 0.7,
      });
    }
  }

  const named = question.match(NAMED_PHRASE);
  if (named && !/^(this|last|next|the|a|an)$/i.test(named[1])) {
    const value = named[1].trim();
    const key = `product:${value.toLowerCase()}`;
    if (!seen.has(key) && value.length > 2) {
      // Prefer brand/product search token
      entities.push({
        kind: "brand",
        value,
        raw: named[0],
        confidence: 0.55,
      });
    }
  }

  // "Moët sales" / brand-first phrasing already covered
  const salesOf = question.match(/\bshow\s+([A-Za-zÀ-ÿ][\w'&.\-]*)\s+sales\b/i);
  if (salesOf) {
    const value = salesOf[1];
    const key = `brand:${value.toLowerCase()}`;
    if (!seen.has(key)) {
      entities.push({
        kind: "brand",
        value,
        raw: salesOf[0],
        confidence: 0.85,
      });
    }
  }

  return entities;
}
