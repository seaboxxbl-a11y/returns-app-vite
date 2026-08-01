/**
 * Promise To Pay service (Sprint 11).
 *
 * Writes ONLY to cc_paymentPromises.
 * Never modifies invoices, customers, sync, matching, or reminder settings.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import type {
  CreatePaymentPromiseInput,
  PaymentPromise,
  PaymentPromiseDashboardStats,
  PaymentPromiseDisplayStatus,
  PaymentPromiseKpis,
  PaymentPromiseStatus,
  UpdatePaymentPromiseInput,
} from "../types/paymentPromises";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import { publishCreditControlEvent } from "../../platform/services/creditControlPublisher";

function promisesCol() {
  return collection(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises);
}

function actorLabel(): string {
  const u = auth.currentUser;
  if (!u) return "unknown";
  return (u.email || u.displayName || u.uid || "unknown").trim() || "unknown";
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function tomorrowKey(now: Date = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function mapPaymentPromise(
  id: string,
  data: Record<string, unknown>
): PaymentPromise {
  const statusRaw = typeof data.status === "string" ? data.status : "Active";
  const status: PaymentPromiseStatus =
    statusRaw === "Fulfilled" ||
    statusRaw === "Broken" ||
    statusRaw === "Cancelled"
      ? statusRaw
      : "Active";

  const invoiceNumbers = Array.isArray(data.invoiceNumbers)
    ? data.invoiceNumbers.filter((x): x is string => typeof x === "string")
    : [];

  return {
    id,
    customerCode:
      typeof data.customerCode === "string" ? data.customerCode.trim() : "",
    customerName:
      typeof data.customerName === "string" ? data.customerName : "",
    invoiceNumbers,
    promiseAmount:
      typeof data.promiseAmount === "number" && Number.isFinite(data.promiseAmount)
        ? data.promiseAmount
        : 0,
    promiseDate:
      typeof data.promiseDate === "string" ? data.promiseDate.slice(0, 10) : "",
    contactPerson:
      typeof data.contactPerson === "string" ? data.contactPerson : "",
    notes: typeof data.notes === "string" ? data.notes : "",
    status,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
    fulfilledAt: typeof data.fulfilledAt === "string" ? data.fulfilledAt : null,
    cancelledAt: typeof data.cancelledAt === "string" ? data.cancelledAt : null,
    deleted: data.deleted === true,
    deletedAt: typeof data.deletedAt === "string" ? data.deletedAt : null,
    deletedBy: typeof data.deletedBy === "string" ? data.deletedBy : null,
  };
}

/**
 * Live display status — Active + past promise date → Broken (never written).
 */
export function displayPromiseStatus(
  promise: PaymentPromise,
  now: Date = new Date()
): PaymentPromiseDisplayStatus {
  if (promise.status === "Active" && promise.promiseDate < todayKey(now)) {
    return "Broken";
  }
  return promise.status;
}

export function validatePromiseInput(args: {
  promiseDate: string;
  promiseAmount: number;
}): string | null {
  if (!args.promiseDate || !/^\d{4}-\d{2}-\d{2}$/.test(args.promiseDate)) {
    return "Promise Date is required.";
  }
  if (
    typeof args.promiseAmount !== "number" ||
    !Number.isFinite(args.promiseAmount) ||
    args.promiseAmount <= 0
  ) {
    return "Promise Amount must be greater than 0.";
  }
  return null;
}

async function loadPromiseOrThrow(id: string): Promise<PaymentPromise> {
  const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Promise not found.");
  return mapPaymentPromise(snap.id, snap.data() as Record<string, unknown>);
}

export async function createPromise(
  input: CreatePaymentPromiseInput
): Promise<PaymentPromise> {
  const customerCode = input.customerCode.trim();
  if (!customerCode) throw new Error("Customer code is required.");

  const err = validatePromiseInput({
    promiseDate: input.promiseDate,
    promiseAmount: input.promiseAmount,
  });
  if (err) throw new Error(err);

  const createdAt = nowIso();
  const payload = {
    customerCode,
    customerName: input.customerName.trim(),
    invoiceNumbers: input.invoiceNumbers.map((n) => n.trim()).filter(Boolean),
    promiseAmount: input.promiseAmount,
    promiseDate: input.promiseDate.slice(0, 10),
    contactPerson: input.contactPerson.trim(),
    notes: input.notes.trim(),
    status: "Active" as const,
    createdAt,
    createdBy: actorLabel(),
    updatedAt: null,
    fulfilledAt: null,
    cancelledAt: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
  };

  const ref = await addDoc(promisesCol(), payload);
  const promise = mapPaymentPromise(ref.id, payload);
  try {
    publishCreditControlEvent({
      eventType: "promise.created",
      user: promise.createdBy,
      entity: "other",
      entityId: promise.id,
      customerId: promise.customerCode,
      customerName: promise.customerName,
      summary: `Promise to pay · ${promise.customerName} · ${promise.promiseAmount}`,
      payload: {
        promiseAmount: promise.promiseAmount,
        promiseDate: promise.promiseDate,
      },
    });
  } catch {
    /* platform fan-out best-effort */
  }
  return promise;
}

export async function updatePromise(
  id: string,
  patch: UpdatePaymentPromiseInput
): Promise<PaymentPromise> {
  const existing = await loadPromiseOrThrow(id);
  if (existing.deleted) throw new Error("Cannot update a deleted promise.");
  if (existing.status !== "Active") {
    throw new Error("Only Active promises can be updated.");
  }

  const nextDate = patch.promiseDate ?? existing.promiseDate;
  const nextAmount = patch.promiseAmount ?? existing.promiseAmount;
  const err = validatePromiseInput({
    promiseDate: nextDate,
    promiseAmount: nextAmount,
  });
  if (err) throw new Error(err);

  const updates: Record<string, unknown> = {
    updatedAt: nowIso(),
  };
  if (patch.invoiceNumbers !== undefined) {
    updates.invoiceNumbers = patch.invoiceNumbers
      .map((n) => n.trim())
      .filter(Boolean);
  }
  if (patch.promiseAmount !== undefined) updates.promiseAmount = nextAmount;
  if (patch.promiseDate !== undefined) updates.promiseDate = nextDate.slice(0, 10);
  if (patch.contactPerson !== undefined) {
    updates.contactPerson = patch.contactPerson.trim();
  }
  if (patch.notes !== undefined) updates.notes = patch.notes.trim();

  const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises, id);
  await updateDoc(ref, updates);
  return loadPromiseOrThrow(id);
}

export async function fulfillPromise(id: string): Promise<PaymentPromise> {
  const existing = await loadPromiseOrThrow(id);
  if (existing.deleted) throw new Error("Cannot fulfill a deleted promise.");
  if (existing.status === "Fulfilled") return existing;

  const now = nowIso();
  await updateDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises, id), {
    status: "Fulfilled",
    fulfilledAt: now,
    updatedAt: now,
  });
  const promise = await loadPromiseOrThrow(id);
  try {
    publishCreditControlEvent({
      eventType: "promise.fulfilled",
      user: actorLabel(),
      entity: "other",
      entityId: promise.id,
      customerId: promise.customerCode,
      customerName: promise.customerName,
      summary: `Promise fulfilled · ${promise.customerName} · ${promise.promiseAmount}`,
      payload: {
        promiseAmount: promise.promiseAmount,
        promiseDate: promise.promiseDate,
      },
    });
  } catch {
    /* platform fan-out best-effort */
  }
  return promise;
}

export async function cancelPromise(id: string): Promise<PaymentPromise> {
  const existing = await loadPromiseOrThrow(id);
  if (existing.deleted) throw new Error("Cannot cancel a deleted promise.");
  if (existing.status === "Cancelled") return existing;

  const now = nowIso();
  await updateDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises, id), {
    status: "Cancelled",
    cancelledAt: now,
    updatedAt: now,
  });
  return loadPromiseOrThrow(id);
}

export async function softDeletePromise(id: string): Promise<void> {
  const existing = await loadPromiseOrThrow(id);
  if (existing.deleted) return;
  await updateDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises, id), {
    deleted: true,
    deletedAt: nowIso(),
    deletedBy: actorLabel(),
    updatedAt: nowIso(),
  });
}

/** All non-deleted promises (single collection read). */
export async function listAllPromises(): Promise<PaymentPromise[]> {
  const snap = await getDocs(promisesCol());
  return snap.docs
    .map((d) => mapPaymentPromise(d.id, d.data() as Record<string, unknown>))
    .filter((p) => !p.deleted)
    .sort((a, b) => a.promiseDate.localeCompare(b.promiseDate));
}

export async function getCustomerPromises(
  customerCode: string
): Promise<PaymentPromise[]> {
  const code = customerCode.trim();
  if (!code) return [];
  const snap = await getDocs(
    query(promisesCol(), where("customerCode", "==", code))
  );
  return snap.docs
    .map((d) => mapPaymentPromise(d.id, d.data() as Record<string, unknown>))
    .filter((p) => !p.deleted)
    .sort((a, b) => b.promiseDate.localeCompare(a.promiseDate));
}

/** Stored Active promises (includes those that display as Broken live). */
export function getOutstandingPromises(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromise[] {
  void now;
  return all.filter((p) => !p.deleted && p.status === "Active");
}

/** Active promises with promise date after today (live display still Active). */
export function getUpcomingPromises(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromise[] {
  const today = todayKey(now);
  return all.filter(
    (p) =>
      !p.deleted &&
      p.status === "Active" &&
      displayPromiseStatus(p, now) === "Active" &&
      p.promiseDate > today
  );
}

/** Live Broken (Active + past date) or stored Broken. */
export function getBrokenPromises(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromise[] {
  return all.filter(
    (p) => !p.deleted && displayPromiseStatus(p, now) === "Broken"
  );
}

export function getPromisesForDate(
  all: PaymentPromise[],
  dateKey: string,
  now: Date = new Date()
): PaymentPromise[] {
  return all.filter(
    (p) =>
      !p.deleted &&
      p.status === "Active" &&
      displayPromiseStatus(p, now) !== "Broken" &&
      p.promiseDate === dateKey
  );
}

export function getPromisesToday(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromise[] {
  return getPromisesForDate(all, todayKey(now), now);
}

export function getPromisesTomorrow(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromise[] {
  return getPromisesForDate(all, tomorrowKey(now), now);
}

export function computeCustomerPromiseKpis(
  promises: PaymentPromise[],
  now: Date = new Date()
): PaymentPromiseKpis {
  const outstanding = getOutstandingPromises(promises, now);
  const broken = getBrokenPromises(promises, now);
  const upcomingOrToday = outstanding.filter(
    (p) => displayPromiseStatus(p, now) === "Active"
  );

  let nextPromiseDate: string | null = null;
  for (const p of upcomingOrToday) {
    if (!nextPromiseDate || p.promiseDate < nextPromiseDate) {
      nextPromiseDate = p.promiseDate;
    }
  }

  return {
    outstandingPromiseAmount: outstanding.reduce(
      (s, p) => s + p.promiseAmount,
      0
    ),
    nextPromiseDate,
    brokenPromiseCount: broken.length,
    activePromiseCount: upcomingOrToday.length,
  };
}

export function computePromiseDashboardStats(
  all: PaymentPromise[],
  now: Date = new Date()
): PaymentPromiseDashboardStats {
  const outstanding = getOutstandingPromises(all, now);
  return {
    promiseTodayCount: getPromisesToday(all, now).length,
    brokenPromiseCount: getBrokenPromises(all, now).length,
    upcomingPromiseCount: getUpcomingPromises(all, now).length,
    totalActivePromiseAmount: outstanding.reduce(
      (s, p) => s + p.promiseAmount,
      0
    ),
  };
}

/** Customer codes with a promise matching the filter kind. */
export function customerCodesForPromiseFilter(
  all: PaymentPromise[],
  kind:
    | "promiseToday"
    | "promiseTomorrow"
    | "brokenPromises"
    | "upcomingPromises"
    | "activePromises",
  now: Date = new Date()
): Set<string> {
  let list: PaymentPromise[] = [];
  if (kind === "promiseToday") list = getPromisesToday(all, now);
  else if (kind === "promiseTomorrow") list = getPromisesTomorrow(all, now);
  else if (kind === "brokenPromises") list = getBrokenPromises(all, now);
  else if (kind === "activePromises")
    list = getOutstandingPromises(all, now);
  else list = getUpcomingPromises(all, now);
  return new Set(list.map((p) => p.customerCode.trim()).filter(Boolean));
}
