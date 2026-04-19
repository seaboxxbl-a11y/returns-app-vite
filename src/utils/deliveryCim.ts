/** Normalize client name for CIM matching (letters, digits, spaces only). */
export function normalizeClientName(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const KNOWN_CIM_CLIENTS = [
  "PARADIS BEACHCOMBER",
  "LUX BELLE MARE",
  "FOUR SEASONS",
];

export function isLikelyCIMClient(name: string): boolean {
  const normalized = normalizeClientName(name);
  return KNOWN_CIM_CLIENTS.some((c) => normalized.includes(c));
}
