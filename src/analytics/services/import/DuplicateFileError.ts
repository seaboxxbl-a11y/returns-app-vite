/**
 * Thrown when the same file hash already exists in ax_importHistory.
 */

export class DuplicateFileError extends Error {
  readonly code = "duplicate_file" as const;

  constructor(message = "This file has already been imported.") {
    super(message);
    this.name = "DuplicateFileError";
  }
}
