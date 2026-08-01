/**
 * Universal Notification & Workflow models (Sprint A13).
 */

export type NotificationType =
  | "information"
  | "success"
  | "warning"
  | "critical"
  | "system";

export type NotificationSource =
  | "payments"
  | "deliveries"
  | "returns"
  | "creditControl"
  | "accountant"
  | "analytics"
  | "reports"
  | "exports"
  | "auditTrail"
  | "search"
  | "authentication"
  | "platform";

export type NotificationStatus =
  | "unread"
  | "read"
  | "dismissed"
  | "archived"
  | "snoozed";

export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export type WorkflowActionKind =
  | "createNotification"
  | "escalate"
  | "logOnly";

export type WorkflowConditionOp =
  | "eq"
  | "neq"
  | "contains"
  | "exists"
  | "gt"
  | "lt";

export type WorkflowCondition = {
  field: string;
  op: WorkflowConditionOp;
  value?: string | number | boolean | null;
};

export type WorkflowAction = {
  kind: WorkflowActionKind;
  notificationType?: NotificationType;
  title?: string;
  body?: string;
  priority?: NotificationPriority;
  href?: string;
};

export type WorkflowRule = {
  id: string;
  name: string;
  source: NotificationSource;
  eventType: string;
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  priority: NotificationPriority;
  enabled: boolean;
  description?: string;
};

export type ModuleEvent = {
  id?: string;
  source: NotificationSource;
  eventType: string;
  timestamp?: string;
  user?: string;
  entity?: string;
  entityId?: string;
  payload?: Record<string, string | number | boolean | null>;
  message?: string;
};

export type AppNotification = {
  id: string;
  type: NotificationType;
  source: NotificationSource;
  title: string;
  body: string;
  status: NotificationStatus;
  priority: NotificationPriority;
  createdAt: string;
  readAt?: string | null;
  dismissedAt?: string | null;
  archivedAt?: string | null;
  snoozedUntil?: string | null;
  href?: string | null;
  entity?: string | null;
  entityId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
  workflowRuleId?: string | null;
};

export type NotificationDatePreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "thisMonth"
  | "all";

export type NotificationFilters = {
  preset?: NotificationDatePreset;
  unreadOnly?: boolean;
  criticalOnly?: boolean;
  source?: NotificationSource | null;
  type?: NotificationType | null;
  status?: NotificationStatus | null;
  searchText?: string | null;
  /** Customer name or id (Sprint C1). */
  customer?: string | null;
  /** Invoice number / id (Sprint C1). */
  invoice?: string | null;
};

export type ChannelPreference = {
  inApp: boolean;
  /** Future channels — stored, not sent in A13. */
  email: boolean;
  whatsapp: boolean;
  sms: boolean;
};

export type NotificationPreferences = {
  userId: string;
  updatedAt: string;
  muted: boolean;
  byType: Partial<Record<NotificationType, ChannelPreference>>;
  bySource: Partial<Record<NotificationSource, ChannelPreference>>;
  defaultChannels: ChannelPreference;
};

export type NotificationQueryResult = {
  items: AppNotification[];
  total: number;
  unreadCount: number;
  tookMs: number;
};

export type NotificationUnsubscribe = () => void;
export type NotificationListener = (notification: AppNotification) => void;

/** Future Firestore / realtime adapters plug here. */
export type NotificationStoreAdapter = {
  load(): AppNotification[] | Promise<AppNotification[]>;
  save(items: AppNotification[]): void | Promise<void>;
};
