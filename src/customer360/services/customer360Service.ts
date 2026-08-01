/**
 * Customer360Service (Sprint A14).
 *
 * Customer ID → adapters + existing services → Aggregate → UI
 */

import type {
  Customer360Bundle,
  Customer360ListItem,
} from "../models/Customer360Types";
import { adapterGetBundle, adapterListCustomers } from "./adapters";
import { loadCustomerAnalyticsSummary } from "./analyticsEnrichment";
import {
  enrichWithAuditTimeline,
  enrichWithNotifications,
} from "./enrichment";

export async function listCustomer360(): Promise<Customer360ListItem[]> {
  return adapterListCustomers();
}

export async function loadCustomer360(
  customerId: string
): Promise<Customer360Bundle> {
  const base = await adapterGetBundle(customerId);

  const [analytics] = await Promise.all([
    loadCustomerAnalyticsSummary({
      customerId: base.customerId,
      customerName: base.profile.customerName,
      fallback: base.analytics,
    }),
  ]);

  const timeline = enrichWithAuditTimeline(base);
  const notifications = enrichWithNotifications(base);

  return {
    ...base,
    analytics,
    timeline,
    notifications,
    loadedAt: new Date().toISOString(),
  };
}

export const Customer360Service = {
  list: listCustomer360,
  load: loadCustomer360,
};

export { setCustomer360Adapter, getCustomer360Adapter } from "./adapters";
export { exportCustomer360, ExportType } from "./customer360Export";
