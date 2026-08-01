/**
 * Default Seaboxx company profile for exports (Sprint A10).
 * Placeholder branding — modules may override via ExportRequest.company.
 */

import type { ExportCompanyProfile } from "../models/ExportTypes";

export const DEFAULT_SEABOXX_COMPANY: ExportCompanyProfile = {
  name: "Seaboxx Ltd",
  addressLines: [
    "Goodlands Business Park",
    "Goodlands, Mauritius",
  ],
  vat: "VAT: XXXXXXXXX",
  brn: "BRN: XXXXXXXXX",
  telephone: "+230 XXX XXXX",
  website: "www.seaboxx.mu",
  email: "info@seaboxx.mu",
  logoDataUrl: null,
};

export function resolveCompany(
  override?: ExportCompanyProfile | null
): ExportCompanyProfile {
  if (!override) return { ...DEFAULT_SEABOXX_COMPANY };
  return {
    ...DEFAULT_SEABOXX_COMPANY,
    ...override,
    addressLines: override.addressLines ?? DEFAULT_SEABOXX_COMPANY.addressLines,
  };
}
