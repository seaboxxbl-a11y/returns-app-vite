import { useEffect, useState } from "react";
import type { SupplierAdjustment } from "../types/adjustment";
import type { SupplierInvoice } from "../types/invoice";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import { subscribeSupplierAdjustments } from "../services/adjustmentService";
import { subscribeSupplierInvoices } from "../services/invoiceService";
import {
  subscribeSupplierAllocations,
  subscribeSupplierPayments,
} from "../services/paymentService";

export function useSupplierTransactions(supplierId: string | undefined) {
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [adjustments, setAdjustments] = useState<SupplierAdjustment[]>([]);
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [allocations, setAllocations] = useState<SupplierAllocation[]>([]);
  const [loading, setLoading] = useState(Boolean(supplierId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supplierId) {
      setInvoices([]);
      setAdjustments([]);
      setPayments([]);
      setAllocations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const ready = {
      invoices: false,
      adjustments: false,
      payments: false,
      allocations: false,
    };

    const markReady = (key: keyof typeof ready) => {
      ready[key] = true;
      if (
        ready.invoices &&
        ready.adjustments &&
        ready.payments &&
        ready.allocations
      ) {
        setLoading(false);
      }
    };

    const unsubInvoices = subscribeSupplierInvoices(
      supplierId,
      (rows) => {
        setInvoices(rows);
        setError(null);
        markReady("invoices");
      },
      (message) => {
        setError(message);
        markReady("invoices");
      }
    );

    const unsubAdjustments = subscribeSupplierAdjustments(
      supplierId,
      (rows) => {
        setAdjustments(rows);
        setError(null);
        markReady("adjustments");
      },
      (message) => {
        setError(message);
        markReady("adjustments");
      }
    );

    const unsubPayments = subscribeSupplierPayments(
      supplierId,
      (rows) => {
        setPayments(rows);
        setError(null);
        markReady("payments");
      },
      (message) => {
        setError(message);
        markReady("payments");
      }
    );

    const unsubAllocations = subscribeSupplierAllocations(
      supplierId,
      (rows) => {
        setAllocations(rows);
        setError(null);
        markReady("allocations");
      },
      (message) => {
        setError(message);
        markReady("allocations");
      }
    );

    return () => {
      unsubInvoices();
      unsubAdjustments();
      unsubPayments();
      unsubAllocations();
    };
  }, [supplierId]);

  return { invoices, adjustments, payments, allocations, loading, error };
}
