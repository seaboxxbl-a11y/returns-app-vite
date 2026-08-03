/**
 * SHA-256 helpers for Analytics import identity (stable doc ids / file hashes).
 */

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** SHA-256 hex digest of an ArrayBuffer (e.g. File.arrayBuffer()). */
export async function sha256HexFromBuffer(
  data: ArrayBuffer
): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

/** SHA-256 hex digest of a UTF-8 string. */
export async function sha256HexFromString(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return toHex(digest);
}
