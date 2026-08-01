import { useMemo } from "react";

type InvoiceItem = {
  id: string;
  supplierId: string;
  type: "INVOICE" | "CREDIT_NOTE";
  date: string;
  currency: string;
  amount: number;
};

type PaymentAllocationItem = {
  supplierId: string;
  invoiceId: string;
  allocatedAmount: number;
};

type PaymentItem = {
  date: string;
  allocations: PaymentAllocationItem[];
};

type SupplierItem = {
  id: string;
  name: string;
};

type SupplierDashboardProps = {
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  suppliers: SupplierItem[];
  selectedSupplierId: string;
};

export default function SupplierDashboard({
  invoices,
  payments,
  suppliers,
  selectedSupplierId,
}: SupplierDashboardProps) {
  const supplierName =
    suppliers.find((s) => s.id === selectedSupplierId)?.name || "Unknown Supplier";

  const metrics = useMemo(() => {
    const supplierInvoices = invoices.filter(
      (inv) => inv.supplierId === selectedSupplierId && inv.type === "INVOICE"
    );

    const invoiceById = new Map(supplierInvoices.map((inv) => [inv.id, inv]));

    const allocationsForSupplier = payments.flatMap((payment) =>
      payment.allocations
        .filter((a) => a.supplierId === selectedSupplierId)
        .map((a) => ({ ...a, paymentDate: payment.date }))
    );

    const allocatedByInvoice = allocationsForSupplier.reduce<Record<string, number>>(
      (acc, allocation) => {
        acc[allocation.invoiceId] = (acc[allocation.invoiceId] || 0) + allocation.allocatedAmount;
        return acc;
      },
      {}
    );

    const totalInvoiced = supplierInvoices.reduce((sum, inv) => sum + inv.amount, 0);
    const totalPaid = allocationsForSupplier.reduce((sum, a) => sum + a.allocatedAmount, 0);

    const outstandingInvoices = supplierInvoices
      .map((inv) => ({
        ...inv,
        remaining: inv.amount - (allocatedByInvoice[inv.id] || 0),
      }))
      .filter((inv) => inv.remaining > 0);

    const totalOutstanding = outstandingInvoices.reduce(
      (sum, inv) => sum + inv.remaining,
      0
    );

    const oldestOutstandingInvoiceDate =
      outstandingInvoices.length > 0
        ? outstandingInvoices
            .map((inv) => inv.date)
            .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0]
        : "-";

    const avgPaymentDelayDays = (() => {
      const delays = allocationsForSupplier
        .map((allocation) => {
          const invoice = invoiceById.get(allocation.invoiceId);
          if (!invoice) return null;
          const invoiceDate = new Date(invoice.date).getTime();
          const paymentDate = new Date(allocation.paymentDate).getTime();
          return Math.floor((paymentDate - invoiceDate) / (1000 * 60 * 60 * 24));
        })
        .filter((v): v is number => v !== null && Number.isFinite(v));

      if (delays.length === 0) return null;
      return Math.round(delays.reduce((sum, d) => sum + d, 0) / delays.length);
    })();

    return {
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      oldestOutstandingInvoiceDate,
      avgPaymentDelayDays,
    };
  }, [invoices, payments, selectedSupplierId]);

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-3">
        Supplier Financial Dashboard - {supplierName}
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Total Invoiced</p>
          <p className="mt-2 text-2xl font-semibold text-gray-900">
            {metrics.totalInvoiced.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Total Paid</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {metrics.totalPaid.toLocaleString()}
          </p>
        </div>
        <div
          className={`rounded-lg border p-4 ${
            metrics.totalOutstanding > 0
              ? "border-rose-100 bg-rose-50"
              : "border-gray-100 bg-gray-50"
          }`}
        >
          <p
            className={`text-xs uppercase tracking-wide ${
              metrics.totalOutstanding > 0 ? "text-rose-700" : "text-gray-500"
            }`}
          >
            Outstanding Balance
          </p>
          <p
            className={`mt-2 text-2xl font-semibold ${
              metrics.totalOutstanding > 0 ? "text-rose-700" : "text-gray-900"
            }`}
          >
            {metrics.totalOutstanding.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Oldest Outstanding Invoice</p>
          <p className="mt-2 text-2xl font-semibold text-gray-900">
            {metrics.oldestOutstandingInvoiceDate}
          </p>
          {metrics.avgPaymentDelayDays !== null && (
            <p className="mt-1 text-xs text-gray-500">
              Avg Payment Delay: {metrics.avgPaymentDelayDays} days
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
