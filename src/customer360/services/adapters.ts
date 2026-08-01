/**
 * Customer 360 data adapters (Sprint A14).
 * Demo adapter now; Firestore / REST / offline plug in later.
 */

import type {
  Customer360Bundle,
  Customer360DataAdapter,
  Customer360ListItem,
} from "../models/Customer360Types";
import { getDemoCustomerBundle, listDemoCustomers } from "./demoCatalog";

export const demoCustomer360Adapter: Customer360DataAdapter = {
  listCustomers() {
    return listDemoCustomers();
  },
  getBundle(customerId: string) {
    const bundle = getDemoCustomerBundle(customerId);
    if (!bundle) {
      throw new Error(`Customer not found: ${customerId}`);
    }
    return bundle;
  },
};

let activeAdapter: Customer360DataAdapter = demoCustomer360Adapter;

export function setCustomer360Adapter(adapter: Customer360DataAdapter): void {
  activeAdapter = adapter;
}

export function getCustomer360Adapter(): Customer360DataAdapter {
  return activeAdapter;
}

export async function adapterListCustomers(): Promise<Customer360ListItem[]> {
  return activeAdapter.listCustomers();
}

export async function adapterGetBundle(
  customerId: string
): Promise<Customer360Bundle> {
  return activeAdapter.getBundle(customerId);
}
