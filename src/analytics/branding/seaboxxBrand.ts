/**
 * Seaboxx Analytics branding — company profile + logo helpers (UI / export only).
 */

import type { ExportCompanyProfile } from "../../export/models/ExportTypes";

export const SEABOXX_BRAND = {
  productName: "SEABOXX ANALYTICS",
  companyName: "Seaboxx Ltd",
  brn: "C12109281",
  vat: "VAT27147881",
  addressLines: [
    "Complexe Ventura Hotel",
    "Route Royale",
    "Grand-Baie",
  ],
  telephone: "(+230) 269 18 12",
  /** Public asset — square logo, never stretch. */
  logoPath: "/seaboxx-logo.png",
} as const;

export function seaboxxExportCompany(
  logoDataUrl?: string | null
): ExportCompanyProfile {
  return {
    name: SEABOXX_BRAND.companyName,
    addressLines: [...SEABOXX_BRAND.addressLines],
    brn: `BRN: ${SEABOXX_BRAND.brn}`,
    vat: `VAT: ${SEABOXX_BRAND.vat}`,
    telephone: SEABOXX_BRAND.telephone,
    website: "www.seaboxx.mu",
    email: "info@seaboxx.mu",
    logoDataUrl: logoDataUrl ?? null,
  };
}

let cachedLogoDataUrl: string | null | undefined;

/** Load logo as data URL (cached). Maintains original aspect ratio. */
export async function loadSeaboxxLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  try {
    const res = await fetch(SEABOXX_BRAND.logoPath);
    if (!res.ok) {
      cachedLogoDataUrl = null;
      return null;
    }
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    cachedLogoDataUrl = null;
    return null;
  }
}

export type ChartReportMeta = {
  reportTitle: string;
  periodLabel?: string | null;
  filtersLabel?: string | null;
  comparisonLabel?: string | null;
  generatedAt?: Date;
};

export function buildReportTitle(
  metricLabel: string,
  dimensionLabel: string,
  options?: { top?: boolean; byQuantity?: boolean }
): string {
  if (options?.top) {
    return `Top ${dimensionLabel} by ${metricLabel}`;
  }
  return `${metricLabel} by ${dimensionLabel}`;
}

export function formatGeneratedAt(d = new Date()): string {
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
