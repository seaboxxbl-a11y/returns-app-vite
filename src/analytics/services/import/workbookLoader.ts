/**
 * Workbook loader — architecture stub (Sprint A2).
 * Excel parsing is intentionally not implemented yet.
 */

export type LoadedWorkbook = {
  fileName: string;
  sheetNames: string[];
  /** Reserved — no sheet data until a later sprint. */
  sheetsLoaded: false;
};

/**
 * Accepts a File reference and returns a structural placeholder.
 * Does NOT parse Excel / XLSX content.
 */
export async function loadWorkbook(file: File): Promise<LoadedWorkbook> {
  return {
    fileName: file.name,
    sheetNames: [],
    sheetsLoaded: false,
  };
}
