/**
 * Reminder Engine foundation (Sprint 8).
 *
 * Writes ONLY to cc_customerReminderSettings (doc id = Client Code).
 * Live reminder tasks are computed in memory — never persisted.
 *
 * Does NOT modify invoices, customers, sync, matching, or status engine.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type {
  CustomerReminderSettings,
  ReminderItem,
  ReminderPriority,
  ReminderType,
} from "../types/reminders";
import {
  REMINDER_DAY_MAX,
  REMINDER_DAY_MIN,
  REMINDER_DEFAULTS,
} from "../types/reminders";
import { toSafeDocId } from "../utils/canalDeVentePersist";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type ReminderSettingsInput = {
  enabled: boolean;
  beforeDueDays: number;
  before60Days: number;
  before90Days: number;
};

function startOfDayMs(d: Date = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

function parseDateMs(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function toDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function daysBetween(fromMs: number, toMs: number): number {
  return Math.floor((toMs - fromMs) / 86_400_000);
}

function sameCalendarDay(aMs: number, bMs: number): boolean {
  return toDateKey(aMs) === toDateKey(bMs);
}

export function reminderSettingsDocId(clientCode: string): string {
  return toSafeDocId(clientCode.trim());
}

export function getDefaultReminderSettings(
  clientCode: string
): CustomerReminderSettings {
  return {
    clientCode: clientCode.trim(),
    enabled: REMINDER_DEFAULTS.enabled,
    beforeDueDays: REMINDER_DEFAULTS.beforeDueDays,
    before60Days: REMINDER_DEFAULTS.before60Days,
    before90Days: REMINDER_DEFAULTS.before90Days,
    createdAt: null,
    updatedAt: null,
    isDefault: true,
  };
}

export function validateReminderSettings(
  input: ReminderSettingsInput
): string | null {
  const fields: Array<[string, number]> = [
    ["beforeDueDays", input.beforeDueDays],
    ["before60Days", input.before60Days],
    ["before90Days", input.before90Days],
  ];
  for (const [name, value] of fields) {
    if (typeof value !== "number" || !Number.isFinite(value) || !Number.isInteger(value)) {
      return `${name} must be an integer.`;
    }
    if (value < REMINDER_DAY_MIN || value > REMINDER_DAY_MAX) {
      return `${name} must be between ${REMINDER_DAY_MIN} and ${REMINDER_DAY_MAX}.`;
    }
  }
  return null;
}

function mapSettings(
  clientCode: string,
  data: Record<string, unknown>
): CustomerReminderSettings {
  const num = (v: unknown, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : fallback;

  return {
    clientCode: clientCode.trim(),
    enabled: typeof data.enabled === "boolean" ? data.enabled : true,
    beforeDueDays: num(data.beforeDueDays, REMINDER_DEFAULTS.beforeDueDays),
    before60Days: num(data.before60Days, REMINDER_DEFAULTS.before60Days),
    before90Days: num(data.before90Days, REMINDER_DEFAULTS.before90Days),
    createdAt: typeof data.createdAt === "string" ? data.createdAt : null,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
    isDefault: false,
  };
}

/**
 * Load settings for one Client Code. Returns virtual defaults if missing.
 */
export async function loadReminderSettings(
  clientCode: string
): Promise<CustomerReminderSettings> {
  const code = clientCode.trim();
  if (!code) return getDefaultReminderSettings("");

  const snap = await getDoc(
    doc(
      db,
      CREDIT_CONTROL_COLLECTIONS.customerReminderSettings,
      reminderSettingsDocId(code)
    )
  );
  if (!snap.exists()) return getDefaultReminderSettings(code);
  return mapSettings(code, snap.data() as Record<string, unknown>);
}

/**
 * Upsert exactly one cc_customerReminderSettings document (id = Client Code).
 */
export async function saveReminderSettings(
  clientCode: string,
  input: ReminderSettingsInput
): Promise<CustomerReminderSettings> {
  const code = clientCode.trim();
  if (!code) throw new Error("Client Code is required.");

  const err = validateReminderSettings(input);
  if (err) throw new Error(err);

  const id = reminderSettingsDocId(code);
  const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.customerReminderSettings, id);
  const existing = await getDoc(ref);
  const now = new Date().toISOString();
  const createdAt =
    existing.exists() && typeof existing.data()?.createdAt === "string"
      ? (existing.data()!.createdAt as string)
      : now;

  const payload = {
    clientCode: code,
    enabled: input.enabled,
    beforeDueDays: input.beforeDueDays,
    before60Days: input.before60Days,
    before90Days: input.before90Days,
    createdAt,
    updatedAt: now,
  };

  await setDoc(ref, payload, { merge: true });

  return {
    ...payload,
    isDefault: false,
  };
}

export function priorityForReminderType(type: ReminderType): ReminderPriority {
  switch (type) {
    case "Pending Customer":
      return 1;
    case "Critical":
      return 2;
    case "Overdue":
      return 3;
    case "90 Day Reminder":
      return 4;
    case "60 Day Reminder":
      return 5;
    case "Due Soon":
      return 6;
    case "Current":
    default:
      return 7;
  }
}

export type ReminderEngineInvoice = {
  invoiceNumber: string;
  clientCode: string | null;
  customerName: string;
  amount: number;
  dueDate: string | number | null;
  status: string;
};

export type ReminderEngineCustomer = {
  clientCode: string;
  customerName: string;
};

/**
 * Compute live reminders for Outstanding invoices.
 * Settings map keyed by Client Code (trimmed). Missing → defaults.
 * Results are never written to Firestore.
 */
export function computeReminders(args: {
  customers: ReminderEngineCustomer[];
  invoices: ReminderEngineInvoice[];
  settingsByClientCode: Map<string, CustomerReminderSettings>;
  pendingCustomerNames?: Set<string>;
  now?: Date;
  /** When true, only include reminders whose trigger date is today. */
  todayOnly?: boolean;
}): ReminderItem[] {
  const now = args.now ?? new Date();
  const todayMs = startOfDayMs(now);
  const pendingNames = args.pendingCustomerNames ?? new Set<string>();
  const customerNameByCode = new Map(
    args.customers.map((c) => [c.clientCode.trim(), c.customerName] as const)
  );

  const out: ReminderItem[] = [];

  for (const inv of args.invoices) {
    if (inv.status !== "Outstanding") continue;
    const code = (inv.clientCode || "").trim();
    if (!code) continue;

    const settings =
      args.settingsByClientCode.get(code) ?? getDefaultReminderSettings(code);
    if (!settings.enabled) continue;

    const dueMs = parseDateMs(inv.dueDate);
    if (dueMs == null) continue;

    const dueDayMs = startOfDayMs(new Date(dueMs));
    const daysUntilDue = daysBetween(todayMs, dueDayMs);
    const daysOverdue = Math.max(0, daysBetween(dueDayMs, todayMs));
    const dueDateStr = toDateKey(dueDayMs);
    const customerName =
      customerNameByCode.get(code) || inv.customerName || "";

    const isPending = pendingNames.has(customerName.trim().toLowerCase());

    const candidates: ReminderType[] = [];

    // Milestone reminder dates (calendar equality with today when todayOnly)
    const dueSoonTriggerMs =
      dueDayMs - settings.beforeDueDays * 86_400_000;
    const day60TriggerMs =
      dueDayMs + (60 - settings.before60Days) * 86_400_000;
    const day90TriggerMs =
      dueDayMs + (90 - settings.before90Days) * 86_400_000;

    const dueSoonToday = sameCalendarDay(dueSoonTriggerMs, todayMs);
    const day60Today = sameCalendarDay(day60TriggerMs, todayMs);
    const day90Today = sameCalendarDay(day90TriggerMs, todayMs);

    if (args.todayOnly) {
      // Settings-driven calendar triggers only (Reminders Today KPI)
      if (dueSoonToday && daysUntilDue >= 0) candidates.push("Due Soon");
      if (day60Today) candidates.push("60 Day Reminder");
      if (day90Today) candidates.push("90 Day Reminder");
      if (day90Today && daysOverdue >= 90) candidates.push("Critical");
      else if (day60Today && daysOverdue > 0) candidates.push("Overdue");
      // Elevate priority when a settings trigger fires today for a pending name
      if (isPending && candidates.length > 0) {
        candidates.push("Pending Customer");
      }
    } else {
      if (isPending) candidates.push("Pending Customer");
      if (daysUntilDue >= 0 && daysUntilDue <= settings.beforeDueDays) {
        candidates.push("Due Soon");
      }
      if (
        daysOverdue >= Math.max(0, 60 - settings.before60Days) &&
        daysOverdue < Math.max(0, 90 - settings.before90Days)
      ) {
        candidates.push("60 Day Reminder");
      }
      if (daysOverdue >= Math.max(0, 90 - settings.before90Days)) {
        candidates.push("90 Day Reminder");
      }
      if (daysOverdue >= 90) candidates.push("Critical");
      else if (daysOverdue > 0) candidates.push("Overdue");
      if (candidates.length === 0) candidates.push("Current");
    }

    // One reminder per invoice — highest priority type wins
    let best: ReminderType | null = null;
    let bestPri: ReminderPriority = 7;
    for (const t of candidates) {
      const p = priorityForReminderType(t);
      if (p < bestPri) {
        bestPri = p;
        best = t;
      }
    }
    if (!best) continue;
    if (args.todayOnly && best === "Current") continue;

    out.push({
      clientCode: code,
      customerName,
      invoiceNumber: inv.invoiceNumber,
      outstandingAmount: inv.amount,
      dueDate: dueDateStr,
      reminderType: best,
      daysUntilDue,
      daysOverdue,
      priority: bestPri,
    });
  }

  out.sort((a, b) => a.priority - b.priority || a.clientCode.localeCompare(b.clientCode));
  return out;
}

/**
 * Load all reminder settings docs (for engine). Missing customers use defaults at compute time.
 */
export async function loadAllReminderSettings(): Promise<
  Map<string, CustomerReminderSettings>
> {
  const snap = await getDocs(
    collection(db, CREDIT_CONTROL_COLLECTIONS.customerReminderSettings)
  );
  const map = new Map<string, CustomerReminderSettings>();
  for (const d of snap.docs) {
    const data = d.data() as Record<string, unknown>;
    const code =
      typeof data.clientCode === "string" && data.clientCode.trim()
        ? data.clientCode.trim()
        : d.id;
    map.set(code, mapSettings(code, data));
  }
  return map;
}

/**
 * Full live engine: read customers + invoices + settings; return reminders.
 * No writes except when caller uses saveReminderSettings separately.
 */
export async function runReminderEngine(opts?: {
  todayOnly?: boolean;
  now?: Date;
}): Promise<ReminderItem[]> {
  const [custSnap, invSnap, settingsMap] = await Promise.all([
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers)),
    getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
    loadAllReminderSettings(),
  ]);

  const customers = custSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      clientCode:
        typeof data.clientCode === "string" ? data.clientCode.trim() : d.id,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
    };
  });

  const invoices: ReminderEngineInvoice[] = invSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      invoiceNumber:
        typeof data.invoiceNumber === "string" ? data.invoiceNumber : d.id,
      clientCode:
        typeof data.clientCode === "string" && data.clientCode.trim()
          ? data.clientCode.trim()
          : null,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
      amount:
        typeof data.amount === "number"
          ? data.amount
          : typeof data.outstandingAmount === "number"
            ? data.outstandingAmount
            : 0,
      dueDate:
        typeof data.dueDate === "string" || typeof data.dueDate === "number"
          ? data.dueDate
          : null,
      status: typeof data.status === "string" ? data.status : "Outstanding",
    };
  });

  return computeReminders({
    customers,
    invoices,
    settingsByClientCode: settingsMap,
    todayOnly: opts?.todayOnly ?? false,
    now: opts?.now,
  });
}

/** Count of invoices whose settings-driven reminder trigger falls on today. */
export async function countRemindersToday(): Promise<number> {
  const items = await runReminderEngine({ todayOnly: true });
  return items.length;
}
