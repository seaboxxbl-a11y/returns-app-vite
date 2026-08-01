/**
 * Smart column mapper using aliases (Sprint A3).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import type { ColumnMatch, ParsedColumn } from "../../models/parser";
import {
  COLUMN_ALIASES_BY_SOURCE,
  type FieldAliasDef,
} from "./columnAliases";
import { normaliseHeaderKey } from "./cellReader";

export type ColumnMappingOutcome = {
  columns: ParsedColumn[];
  matches: ColumnMatch[];
  mappedFields: Set<string>;
  duplicateHeaders: string[];
  missingRequired: string[];
};

function aliasIndex(defs: FieldAliasDef[]): Map<string, FieldAliasDef> {
  const map = new Map<string, FieldAliasDef>();
  for (const def of defs) {
    for (const alias of def.aliases) {
      map.set(normaliseHeaderKey(alias), def);
    }
    map.set(normaliseHeaderKey(def.field), def);
  }
  return map;
}

export function mapHeaderRow(
  headerCells: unknown[],
  sourceType: AnalyticsImportSourceType
): ColumnMappingOutcome {
  const defs = COLUMN_ALIASES_BY_SOURCE[sourceType];
  const byAlias = aliasIndex(defs);
  const seenHeaders = new Map<string, number>();
  const duplicateHeaders: string[] = [];
  const columns: ParsedColumn[] = [];
  const matches: ColumnMatch[] = [];
  const mappedFields = new Set<string>();

  headerCells.forEach((cell, sourceIndex) => {
    const sourceHeader = String(cell ?? "").trim();
    const key = normaliseHeaderKey(sourceHeader);
    if (!key) {
      columns.push({
        sourceHeader,
        sourceIndex,
        targetField: null,
        confidence: "none",
      });
      return;
    }
    if (seenHeaders.has(key)) {
      duplicateHeaders.push(sourceHeader || `col_${sourceIndex}`);
    } else {
      seenHeaders.set(key, sourceIndex);
    }

    const def = byAlias.get(key);
    if (def && !mappedFields.has(def.field)) {
      mappedFields.add(def.field);
      columns.push({
        sourceHeader,
        sourceIndex,
        targetField: def.field,
        confidence: key === normaliseHeaderKey(def.field) ? "exact" : "alias",
      });
      matches.push({
        targetField: def.field,
        sourceHeader,
        sourceIndex,
        matchedAlias: key,
      });
    } else {
      columns.push({
        sourceHeader,
        sourceIndex,
        targetField: null,
        confidence: "none",
      });
    }
  });

  const missingRequired = defs
    .filter((d) => d.required && !mappedFields.has(d.field))
    .map((d) => d.field);

  return {
    columns,
    matches,
    mappedFields,
    duplicateHeaders,
    missingRequired,
  };
}

export function scoreHeaderRow(
  headerCells: unknown[],
  sourceType: AnalyticsImportSourceType
): number {
  return mapHeaderRow(headerCells, sourceType).matches.length;
}
