/** Delivery V3 document shape — display / UI only (matches Firestore). */

export type DeliveryV3 = {
  id: string;
  invoice: string;
  client: string;
  region: string;
  fileUrl: string;
  status: "new" | "ready" | "signed" | "completed" | string;
  sendToCIM?: boolean;
  createdAt?: unknown;
  opsSigned?: boolean;
  opsSignedAt?: unknown;
  opsSignedBy?: string;
  clientSigned?: boolean;
  clientSignedAt?: unknown;
  clientSignedBy?: string;
  completedAt?: unknown;
  visibleUntil?: number;
  deliveryDate?: string | null;
  plannedDate?: unknown;
  deliveryType?: "normal" | "logidis";
  logidisPhotoUrl?: string;
};

export type SidebarViewId =
  | "today"
  | "pending"
  | "in_progress"
  | "delivered"
  | "failed"
  | "scheduled"
  | "drivers"
  | "routes"
  | "pod"
  | "analytics";
