export type ParsedColumn = {
  sourceHeader: string;
  sourceIndex: number;
  targetField: string | null;
  confidence: "exact" | "alias" | "none";
};
