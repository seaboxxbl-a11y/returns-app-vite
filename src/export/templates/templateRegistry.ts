/**
 * Export template registry (Sprint A10).
 * Layout metadata only — no business calculations.
 */

import type { ExportMeta, ExportTemplateId } from "../models/ExportTypes";

export type ExportTemplateDefinition = {
  id: ExportTemplateId;
  name: string;
  description: string;
  defaultOrientation: "portrait" | "landscape" | "auto";
  showSummary: boolean;
  showTotals: boolean;
  showNotes: boolean;
  showSignature: boolean;
  showPhotos: boolean;
};

export const EXPORT_TEMPLATES: ExportTemplateDefinition[] = [
  {
    id: "statementOfAccount",
    name: "Statement of Account",
    description: "Customer statement layout with balances and period header.",
    defaultOrientation: "portrait",
    showSummary: true,
    showTotals: true,
    showNotes: true,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "customerLedger",
    name: "Customer Ledger",
    description: "Ledger-style transactional listing.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "salesReport",
    name: "Sales Report",
    description: "Sales performance tabular report.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "productReport",
    name: "Product Report",
    description: "Product / SKU performance report.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "paymentReport",
    name: "Payment Report",
    description: "Payment collections listing.",
    defaultOrientation: "portrait",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "deliveryReport",
    name: "Delivery Report",
    description: "Delivery run / status report.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: false,
    showNotes: true,
    showSignature: true,
    showPhotos: true,
  },
  {
    id: "returnReport",
    name: "Return Report",
    description: "Returns listing report.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: true,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "creditControlReport",
    name: "Credit Control Report",
    description: "Credit control operational report.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: true,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "executiveReport",
    name: "Executive Report",
    description: "Executive summary export layout.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "comparisonReport",
    name: "Comparison Report",
    description: "Comparison Studio export layout.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "analyticsReport",
    name: "Analytics Report",
    description: "Generic Analytics report layout.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: false,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "insightsReport",
    name: "Insights Report",
    description: "Seaboxx Insights export layout.",
    defaultOrientation: "landscape",
    showSummary: true,
    showTotals: true,
    showNotes: true,
    showSignature: false,
    showPhotos: false,
  },
  {
    id: "paymentReceipt",
    name: "Payment Receipt",
    description: "Professional payment receipt (template only).",
    defaultOrientation: "portrait",
    showSummary: true,
    showTotals: true,
    showNotes: true,
    showSignature: true,
    showPhotos: true,
  },
];

export function getExportTemplate(
  id: ExportTemplateId | undefined
): ExportTemplateDefinition | null {
  if (!id) return null;
  return EXPORT_TEMPLATES.find((t) => t.id === id) ?? null;
}

export function applyTemplateDefaults(meta: ExportMeta): ExportMeta {
  const tpl = getExportTemplate(meta.templateId);
  if (!tpl) return meta;
  return {
    ...meta,
    orientation: meta.orientation ?? tpl.defaultOrientation,
    showSummary: meta.showSummary ?? tpl.showSummary,
    showTotals: meta.showTotals ?? tpl.showTotals,
    showNotes: meta.showNotes ?? tpl.showNotes,
    showSignature: meta.showSignature ?? tpl.showSignature,
    showPhotos: meta.showPhotos ?? tpl.showPhotos,
    showPageNumbers: meta.showPageNumbers ?? true,
  };
}
