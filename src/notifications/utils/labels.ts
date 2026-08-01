import type {
  NotificationSource,
  NotificationType,
} from "../models/NotificationTypes";

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  information: "Information",
  success: "Success",
  warning: "Warning",
  critical: "Critical",
  system: "System",
};

export const NOTIFICATION_SOURCE_LABELS: Record<NotificationSource, string> = {
  payments: "Payments",
  deliveries: "Deliveries",
  returns: "Returns",
  creditControl: "Credit Control",
  accountant: "Accountant",
  analytics: "Analytics",
  reports: "Reports",
  exports: "Exports",
  auditTrail: "Audit Trail",
  search: "Search",
  authentication: "Authentication",
  platform: "Platform",
};
