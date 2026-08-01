/**
 * Analytics import modes — architecture only (Sprint A1).
 * No parsers, no Firestore, no processing.
 */

export const ANALYTICS_IMPORT_MODES = {
  /** First full load of a domain into Analytics storage (future). */
  initial: "initial",
  /** Append/update using unique keys; preserve history where applicable. */
  incremental: "incremental",
  /** Controlled full rebuild when integrity requires a clean slate. */
  rebuild: "rebuild",
} as const;

export type AnalyticsImportMode =
  (typeof ANALYTICS_IMPORT_MODES)[keyof typeof ANALYTICS_IMPORT_MODES];

export type ImportModeDefinition = {
  mode: AnalyticsImportMode;
  label: string;
  description: string;
};

export const IMPORT_MODE_DEFINITIONS: ImportModeDefinition[] = [
  {
    mode: ANALYTICS_IMPORT_MODES.initial,
    label: "Initial Import",
    description:
      "First complete load of a data domain. Establishes baseline history.",
  },
  {
    mode: ANALYTICS_IMPORT_MODES.incremental,
    label: "Incremental Import",
    description:
      "Subsequent loads that upsert by unique key without unnecessary full wipe.",
  },
  {
    mode: ANALYTICS_IMPORT_MODES.rebuild,
    label: "Rebuild Import",
    description:
      "Full controlled rebuild of a domain when integrity or schema requires it.",
  },
];
