import { useMemo } from "react";

type InvoiceItem = {
  id: string;
  supplierId: string;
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
  allocations: PaymentAllocationItem[];
};

type SupplierItem = {
  id: string;
  name: string;
  defaultCurrency?: string;
};

type GlobalDashboardProps = {
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  suppliers: SupplierItem[];
};

type SupplierRow = {
  key: string;
  supplierName: string;
  currency: string;
  totalInvoiced: number;
  totalPaid: number;
  outstanding: number;
  oldestInvoiceDate: string;
};

export default function GlobalDashboard({
  invoices,
  payments,
  suppliers,
}: GlobalDashboardProps) {
  const rows = useMemo(() => {
    const allocatedByInvoice = payments.reduce<Record<string, number>>((acc, payment) => {
      payment.allocations.forEach((allocation) => {
        acc[allocation.invoiceId] =
          (acc[allocation.invoiceId] || 0) + allocation.allocatedAmount;
      });
      return acc;
    }, {});

    const invoiceWithBalances = invoices.map((inv) => {
      const paid = allocatedByInvoice[inv.id] || 0;
      const remaining = inv.amount - paid;
      return { ...inv, paid, remaining };
    });

    const grouped = invoiceWithBalances.reduce<Record<string, typeof invoiceWithBalances>>(
      (acc, inv) => {
        const key = `${inv.supplierId}__${inv.currency}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(inv);
        return acc;
      },
      {}
    );

    const rowsBySupplierCurrency = Object.entries(grouped).map(([key, groupInvoices]) => {
      const [supplierId, currency] = key.split("__");
      const supplierName =
        suppliers.find((s) => s.id === supplierId)?.name || "Unknown Supplier";
      const totalInvoiced = groupInvoices.reduce((sum, inv) => sum + inv.amount, 0);
      const totalPaid = groupInvoices.reduce((sum, inv) => sum + inv.paid, 0);
      const outstanding = groupInvoices.reduce((sum, inv) => sum + inv.remaining, 0);
      const outstandingInvoices = groupInvoices.filter(
        (inv) => inv.amount - inv.paid > 0
      );
      const oldestInvoiceDate =
        outstandingInvoices.length > 0
          ? outstandingInvoices
              .map((inv) => inv.date)
              .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0]
          : "-";

      return {
        key,
        supplierName,
        currency,
        totalInvoiced,
        totalPaid,
        outstanding,
        oldestInvoiceDate,
      } as SupplierRow;
    });

    const suppliersWithNoInvoices = suppliers
      .filter((supplier) => !invoiceWithBalances.some((inv) => inv.supplierId === supplier.id))
      .map((supplier) => ({
        key: `${supplier.id}__${supplier.defaultCurrency || "-"}`,
        supplierName: supplier.name,
        currency: supplier.defaultCurrency || "-",
        totalInvoiced: 0,
        totalPaid: 0,
        outstanding: 0,
        oldestInvoiceDate: "-",
      }));

    return [...rowsBySupplierCurrency, ...suppliersWithNoInvoices].sort(
      (a, b) => b.outstanding - a.outstanding
    );
  }, [invoices, payments, suppliers]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          totalInvoicedAll: acc.totalInvoicedAll + row.totalInvoiced,
          totalPaidAll: acc.totalPaidAll + row.totalPaid,
          totalOutstandingAll: acc.totalOutstandingAll + row.outstanding,
        }),
        { totalInvoicedAll: 0, totalPaidAll: 0, totalOutstandingAll: 0 }
      ),
    [rows]
  );

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100 space-y-4">
      <h3 className="text-base font-semibold text-gray-900">Global Supplier Financial Dashboard</h3>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
          <p className="text-xs uppercase tracking-wide text-gray-500">Total Invoiced</p>
          <p className="mt-2 text-2xl font-semibold text-gray-900">
            {totals.totalInvoicedAll.toLocaleString()}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Total Paid</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">
            {totals.totalPaidAll.toLocaleString()}
          </p>
        </div>
        <div
          className={`rounded-lg border p-4 ${
            totals.totalOutstandingAll > 0
              ? "border-rose-100 bg-rose-50"
              : "border-gray-100 bg-gray-50"
          }`}
        >
          <p
            className={`text-xs uppercase tracking-wide ${
              totals.totalOutstandingAll > 0 ? "text-rose-700" : "text-gray-500"
            }`}
          >
            Total Outstanding
          </p>
          <p
            className={`mt-2 text-2xl font-semibold ${
              totals.totalOutstandingAll > 0 ? "text-rose-700" : "text-gray-900"
            }`}
          >
            {totals.totalOutstandingAll.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Supplier Name</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">Total Invoiced</th>
              <th className="py-2 pr-3">Total Paid</th>
              <th className="py-2 pr-3">Outstanding</th>
              <th className="py-2 pr-3">Oldest Invoice Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-gray-100 hover:bg-gray-50/70">
                <td className="py-2 pr-3 text-gray-800">{row.supplierName}</td>
                <td className="py-2 pr-3 text-gray-700">{row.currency}</td>
                <td className="py-2 pr-3 text-gray-700">{row.totalInvoiced.toLocaleString()}</td>
                <td className="py-2 pr-3 text-emerald-700">{row.totalPaid.toLocaleString()}</td>
                <td className={`${row.outstanding > 0 ? "text-rose-700" : "text-gray-700"} py-2 pr-3 font-medium`}>
                  {row.outstanding.toLocaleString()}
                </td>
                <td className="py-2 pr-3 text-gray-700">{row.oldestInvoiceDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
