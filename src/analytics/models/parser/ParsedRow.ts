export type ParsedRow = {
  rowIndex: number;
  /** 1-based Excel row number. */
  excelRowNumber: number;
  values: Record<string, string | number | null>;
  issues: string[];
};
