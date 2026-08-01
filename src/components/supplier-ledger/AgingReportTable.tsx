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
  invoiceId: string;
  allocatedAmount: number;
};

type PaymentItem = {
  allocations: PaymentAllocationItem[];
};

type SupplierItem = {
  id: string;
  name: string;
};

type AgingReportTableProps = {
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  suppliers: SupplierItem[];
  selectedSupplierId: string;
};

type CurrencyAging = {
  currency: string;
  bucket0to30: number;
  bucket31to60: number;
  bucket61to90: number;
  bucket90plus: number;
  totalOutstanding: number;
};

export default function AgingReportTable({
  invoices,
  payments,
  suppliers,
  selectedSupplierId,
}: AgingReportTableProps) {
  const supplierName =
    suppliers.find((s) => s.id === selectedSupplierId)?.name || "Unknown Supplier";

  const rows = useMemo(() => {
    const supplierInvoices = invoices.filter(
      (i) => i.supplierId === selectedSupplierId && i.type === "INVOICE"
    );

    const allocatedByInvoiceId = payments.reduce<Record<string, number>>(
      (acc, payment) => {
        payment.allocations.forEach((allocation) => {
          acc[allocation.invoiceId] =
            (acc[allocation.invoiceId] || 0) + allocation.allocatedAmount;
        });
        return acc;
      },
      {}
    );

    const outstandingInvoices = supplierInvoices
      .map((invoice) => {
        const allocatedAmount = allocatedByInvoiceId[invoice.id] || 0;
        const remaining = invoice.amount - allocatedAmount;
        return { ...invoice, remaining };
      })
      .filter((invoice) => invoice.remaining > 0);

    const groupedByCurrency = outstandingInvoices.reduce<
      Record<string, typeof outstandingInvoices>
    >((acc, invoice) => {
      if (!acc[invoice.currency]) acc[invoice.currency] = [];
      acc[invoice.currency].push(invoice);
      return acc;
    }, {});

    const today = new Date();

    return Object.entries(groupedByCurrency).map(([currency, currencyInvoices]) => {
      let bucket0to30 = 0;
      let bucket31to60 = 0;
      let bucket61to90 = 0;
      let bucket90plus = 0;

      currencyInvoices.forEach((invoice) => {
        const ageInDays = Math.floor(
          (today.getTime() - new Date(invoice.date).getTime()) / (1000 * 60 * 60 * 24)
        );

        if (ageInDays <= 30) {
          bucket0to30 += invoice.remaining;
        } else if (ageInDays <= 60) {
          bucket31to60 += invoice.remaining;
        } else if (ageInDays <= 90) {
          bucket61to90 += invoice.remaining;
        } else {
          bucket90plus += invoice.remaining;
        }
      });

      const totalOutstanding = bucket0to30 + bucket31to60 + bucket61to90 + bucket90plus;

      return {
        currency,
        bucket0to30,
        bucket31to60,
        bucket61to90,
        bucket90plus,
        totalOutstanding,
      } as CurrencyAging;
    });
  }, [invoices, payments, selectedSupplierId]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, row) => ({
          total0to30: acc.total0to30 + row.bucket0to30,
          total31to60: acc.total31to60 + row.bucket31to60,
          total61to90: acc.total61to90 + row.bucket61to90,
          total90plus: acc.total90plus + row.bucket90plus,
          grandTotal: acc.grandTotal + row.totalOutstanding,
        }),
        {
          total0to30: 0,
          total31to60: 0,
          total61to90: 0,
          total90plus: 0,
          grandTotal: 0,
        }
      ),
    [rows]
  );

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-3">Supplier Aging Report</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Supplier Name</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">0-30 Days</th>
              <th className="py-2 pr-3">31-60 Days</th>
              <th className="py-2 pr-3">61-90 Days</th>
              <th className="py-2 pr-3">90+ Days</th>
              <th className="py-2 pr-3">Total Outstanding</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-gray-500">
                  No outstanding invoices for this supplier.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={`${selectedSupplierId}-${row.currency}`} className="border-b border-gray-100">
                  <td className="py-2 pr-3 text-gray-800">{supplierName}</td>
                  <td className="py-2 pr-3 text-gray-700">{row.currency}</td>
                  <td className="py-2 pr-3 text-gray-700 text-right">{row.bucket0to30.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-amber-700 text-right">{row.bucket31to60.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-orange-700 text-right">{row.bucket61to90.toLocaleString()}</td>
                  <td className="py-2 pr-3 text-rose-700 text-right">{row.bucket90plus.toLocaleString()}</td>
                  <td className="py-2 pr-3 font-medium text-gray-900 text-right">
                    {row.totalOutstanding.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
            {rows.length > 0 && (
              <tr className="bg-gray-100 font-semibold border-t border-gray-200">
                <td className="py-2 pr-3 text-gray-900">TOTAL</td>
                <td className="py-2 pr-3 text-gray-700">-</td>
                <td className="py-2 pr-3 text-gray-900 text-right">{totals.total0to30.toLocaleString()}</td>
                <td className="py-2 pr-3 text-amber-800 text-right">{totals.total31to60.toLocaleString()}</td>
                <td className="py-2 pr-3 text-orange-800 text-right">{totals.total61to90.toLocaleString()}</td>
                <td className="py-2 pr-3 text-rose-800 text-right">{totals.total90plus.toLocaleString()}</td>
                <td className="py-2 pr-3 text-gray-900 text-right">{totals.grandTotal.toLocaleString()}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
