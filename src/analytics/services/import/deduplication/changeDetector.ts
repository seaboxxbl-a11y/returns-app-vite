/**
 * Change detector helpers (Sprint A4).
 */

import type { EntityChange } from "../../../models/import/ImportResult";

export function detectEntityChanges(changes: EntityChange[]): {
  created: number;
  updated: number;
  skipped: number;
} {
  let created = 0;
  let updated = 0;
  let skipped = 0;
  for (const c of changes) {
    if (c.kind === "create") created += 1;
    else if (c.kind === "update") updated += 1;
    else skipped += 1;
  }
  return { created, updated, skipped };
}
