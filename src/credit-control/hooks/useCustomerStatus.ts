/**
 * Collection status hooks (Sprint 7) — read-only.
 * Reuse loaded invoice arrays; fetch invoices/pending once for list views.
 */

import { useEffect, useMemo, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../services/collections";
import {
  buildCustomerStatusIndex,
  computeCustomerStatus,
  countStatuses,
  statusIndexKey,
  type CollectionStatus,
  type CustomerStatusResult,
  type StatusInvoiceInput,
} from "../services/customerStatusService";

type InvoiceRow = StatusInvoiceInput & { clientCode: string | null };

type SharedStatusSources = {
  invoices: InvoiceRow[];
  pendingNames: string[];
  loading: boolean;
  error: string | null;
};

function useSharedStatusSources(): SharedStatusSources {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [pendingNames, setPendingNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const [invSnap, pendingSnap] = await Promise.all([
          getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
          getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)),
        ]);
        if (cancelled) return;

        setInvoices(
          invSnap.docs.map((d) => {
            const data = d.data() as Record<string, unknown>;
            return {
              invoiceNumber:
                typeof data.invoiceNumber === "string"
                  ? data.invoiceNumber
                  : d.id,
              amount:
                typeof data.amount === "number"
                  ? data.amount
                  : typeof data.outstandingAmount === "number"
                    ? data.outstandingAmount
                    : 0,
              dueDate:
                typeof data.dueDate === "string" ||
                typeof data.dueDate === "number"
                  ? data.dueDate
                  : null,
              status:
                typeof data.status === "string" ? data.status : "Outstanding",
              clientCode:
                typeof data.clientCode === "string" && data.clientCode.trim()
                  ? data.clientCode.trim()
                  : null,
            };
          })
        );

        const names: string[] = [];
        for (const d of pendingSnap.docs) {
          const data = d.data() as Record<string, unknown>;
          const st = typeof data.status === "string" ? data.status : "pending";
          if (st !== "pending" && st !== "Pending") continue;
          if (
            typeof data.customerName === "string" &&
            data.customerName.trim()
          ) {
            names.push(data.customerName.trim());
          }
        }
        setPendingNames(names);
      } catch (e) {
        if (!cancelled) {
          setInvoices([]);
          setPendingNames([]);
          setError(
            e instanceof Error ? e.message : "Failed to load status data."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { invoices, pendingNames, loading, error };
}

/** Pending names only — for profile when invoices are already loaded. */
function usePendingCustomerNames(): {
  pendingNames: string[];
  loading: boolean;
  error: string | null;
} {
  const [pendingNames, setPendingNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDocs(
          collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)
        );
        if (cancelled) return;
        const names: string[] = [];
        for (const d of snap.docs) {
          const data = d.data() as Record<string, unknown>;
          const st = typeof data.status === "string" ? data.status : "pending";
          if (st !== "pending" && st !== "Pending") continue;
          if (
            typeof data.customerName === "string" &&
            data.customerName.trim()
          ) {
            names.push(data.customerName.trim());
          }
        }
        setPendingNames(names);
      } catch (e) {
        if (!cancelled) {
          setPendingNames([]);
          setError(
            e instanceof Error ? e.message : "Failed to load pending customers."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { pendingNames, loading, error };
}

/**
 * Batch statuses for Customers list / dashboard counts.
 * One invoices + pending getDocs for the page.
 */
export function useCustomerStatuses(
  customers: Array<{ clientCode: string; customerName: string }>
): {
  statusByKey: Map<string, CustomerStatusResult>;
  statusCounts: Record<CollectionStatus, number>;
  loading: boolean;
  error: string | null;
  getStatus: (
    clientCode: string,
    customerName: string
  ) => CustomerStatusResult | undefined;
} {
  const { invoices, pendingNames, loading, error } = useSharedStatusSources();

  const statusByKey = useMemo(
    () =>
      buildCustomerStatusIndex({
        customers,
        invoices,
        pendingCustomerNames: pendingNames,
      }),
    [customers, invoices, pendingNames]
  );

  const statusCounts = useMemo(
    () => countStatuses(statusByKey.values()),
    [statusByKey]
  );

  return {
    statusByKey,
    statusCounts,
    loading,
    error,
    getStatus: (clientCode, customerName) =>
      statusByKey.get(statusIndexKey(clientCode, customerName)),
  };
}

/**
 * Single customer status. Pass invoices already loaded (e.g. Customer Account).
 * Only fetches pending names to evaluate Priority 1.
 */
export function useCustomerStatus(args: {
  customerName: string;
  invoices: StatusInvoiceInput[];
}): {
  status: CustomerStatusResult | null;
  loading: boolean;
  error: string | null;
} {
  const { pendingNames, loading, error } = usePendingCustomerNames();

  const status = useMemo(() => {
    if (loading) return null;
    const isPending = pendingNames.some(
      (n) =>
        n.trim().toLowerCase() ===
        (args.customerName || "").trim().toLowerCase()
    );
    return computeCustomerStatus(args.invoices, isPending);
  }, [args.customerName, args.invoices, pendingNames, loading]);

  return { status, loading, error };
}
