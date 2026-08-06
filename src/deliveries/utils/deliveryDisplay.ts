import type { DeliveryV3 } from "../types/deliveryV3";

export function isV3ClientSigned(d: DeliveryV3): boolean {
  return d.status === "signed" || d.clientSigned === true;
}

export function isLogidisDelivery(d: { deliveryType?: string }): boolean {
  return (d.deliveryType ?? "normal") === "logidis";
}

export function formatDeliveryDateDisplay(iso: string | null | undefined): string | null {
  const s = String(iso ?? "").trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return s;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return "—";
  try {
    const d =
      typeof ts === "object" &&
      ts !== null &&
      "toDate" in ts &&
      typeof (ts as { toDate: () => Date }).toDate === "function"
        ? (ts as { toDate: () => Date }).toDate()
        : new Date(ts as string | number);
    return d.toLocaleString();
  } catch {
    return "—";
  }
}

export type DeliveryCardModel = {
  id: string;
  invoice: string;
  customer: string;
  address: string;
  driver: string;
  vehicle: string;
  region: string;
  priority: string;
  deliveryWindow: string;
  status: string;
  preparationStatus: string;
  signatureStatus: string;
  collectionAmount: string;
  specialInstructions: string;
  signed: boolean;
};

export function toDeliveryCardModel(d: DeliveryV3): DeliveryCardModel {
  const signed = isV3ClientSigned(d);
  const sched = formatDeliveryDateDisplay(d.deliveryDate);
  const ext = d as DeliveryV3 & Record<string, unknown>;

  return {
    id: d.id,
    invoice: d.invoice || "—",
    customer: d.client || String(ext.clientName ?? "—"),
    address: String(ext.address ?? ext.deliveryAddress ?? "—"),
    driver: d.opsSignedBy || String(ext.driverName ?? "—"),
    vehicle: String(ext.vehicle ?? "—"),
    region: d.region || "—",
    priority: isLogidisDelivery(d) ? "Logidis" : "Standard",
    deliveryWindow: sched || formatTimestamp(d.plannedDate) || "—",
    status: String(d.status ?? "new").toUpperCase(),
    preparationStatus: d.opsSignedAt ? "Prepared" : "Pending prep",
    signatureStatus: signed ? "Signed" : "Awaiting signature",
    collectionAmount: ext.collectionAmount != null ? String(ext.collectionAmount) : "—",
    specialInstructions: d.sendToCIM ? "Send to CIM on completion" : "—",
    signed,
  };
}

export function statusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === "signed" || s === "completed") return "dlv-badge--success";
  if (s === "ready") return "dlv-badge--ready";
  if (s === "new") return "dlv-badge--pending";
  return "dlv-badge--muted";
}
