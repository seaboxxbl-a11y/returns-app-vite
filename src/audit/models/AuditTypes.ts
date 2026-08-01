/**
 * Universal Audit Trail models (Sprint A12).
 */

export type AuditModule =
  | "payments"
  | "deliveries"
  | "returns"
  | "creditControl"
  | "accountant"
  | "analytics"
  | "reports"
  | "exports"
  | "search"
  | "users"
  | "authentication"
  | "platform";

export type AuditEntityKind =
  | "customer"
  | "invoice"
  | "creditNote"
  | "payment"
  | "delivery"
  | "return"
  | "driver"
  | "user"
  | "report"
  | "export"
  | "search"
  | "session"
  | "other";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "view"
  | "export"
  | "import"
  | "login"
  | "logout"
  | "search"
  | "assign"
  | "approve"
  | "reject"
  | "print"
  | "run"
  | "other";

export type AuditEvent = {
  id: string;
  timestamp: string;
  user: string;
  action: AuditAction;
  module: AuditModule;
  entity: AuditEntityKind;
  entityId: string;
  entityLabel?: string;
  oldValue?: unknown;
  newValue?: unknown;
  metadata?: Record<string, string | number | boolean | null>;
  summary?: string;
};

export type AuditDatePreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "thisMonth"
  | "custom"
  | "all";

export type AuditFilters = {
  preset?: AuditDatePreset;
  dateFrom?: string | null;
  dateTo?: string | null;
  user?: string | null;
  module?: AuditModule | null;
  action?: AuditAction | null;
  entity?: AuditEntityKind | null;
  entityId?: string | null;
  searchText?: string | null;
};

export type AuditTimelineKind =
  | "customer"
  | "invoice"
  | "payment"
  | "driver"
  | "user"
  | "global";

export type AuditTimelineItem = {
  event: AuditEvent;
  title: string;
  description: string;
  tone: "neutral" | "positive" | "negative" | "accent";
};

export type AuditTimeline = {
  kind: AuditTimelineKind;
  subjectId: string;
  subjectLabel: string;
  items: AuditTimelineItem[];
  from?: string | null;
  to?: string | null;
};

export type AuditQueryResult = {
  events: AuditEvent[];
  total: number;
  tookMs: number;
};

/** Future realtime subscription handle. */
export type AuditUnsubscribe = () => void;

export type AuditRealtimeListener = (event: AuditEvent) => void;
