import { useMemo, useState } from "react";

type InvoiceItem = {
  id: string;
  date: string;
  invoiceNumber: string;
  supplierName: string;
  currency: string;
  amount: number;
};

type PaymentAllocationItem = {
  supplierId: string;
};

type PaymentItem = {
  id: string;
  date: string;
  reference: string;
  currency: string;
  totalAmount: number;
  status: "ACTIVE" | "REVERSED";
  allocations: PaymentAllocationItem[];
};

type SupplierItem = {
  id: string;
  name: string;
};

type LedgerRow = {
  id: string;
  date: string;
  type: "INVOICE" | "PAYMENT" | "REVERSAL";
  reference: string;
  supplierName: string;
  currency: string;
  debit: number;
  credit: number;
  runningBalance: number;
};

type GeneralLedgerTableProps = {
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  suppliers: SupplierItem[];
};

export default function GeneralLedgerTable({
  invoices,
  payments,
  suppliers,
}: GeneralLedgerTableProps) {
  const [currencyFilter, setCurrencyFilter] = useState<string>("EUR");

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s.name])),
    [suppliers]
  );

  const allRows = useMemo(() => {
    const invoiceRows: Omit<LedgerRow, "runningBalance">[] = invoices.map((invoice) => ({
      id: `inv-${invoice.id}`,
      date: invoice.date,
      type: "INVOICE",
      reference: invoice.invoiceNumber,
      supplierName: invoice.supplierName,
      currency: invoice.currency,
      debit: invoice.amount,
      credit: 0,
    }));

    const paymentRows: Omit<LedgerRow, "runningBalance">[] = payments.map((payment) => {
      const supplierNames = Array.from(
        new Set(
          payment.allocations.map(
            (allocation) => supplierMap.get(allocation.supplierId) || allocation.supplierId
          )
        )
      );
      const isReversal = payment.status === "REVERSED";

      return {
        id: `pay-${payment.id}`,
        date: payment.date,
        type: isReversal ? "REVERSAL" : "PAYMENT",
        reference: payment.reference,
        supplierName: supplierNames.join(", ") || "-",
        currency: payment.currency,
        debit: isReversal ? Math.abs(payment.totalAmount) : 0,
        credit: isReversal ? 0 : payment.totalAmount,
      };
    });

    return [...invoiceRows, ...paymentRows];
  }, [invoices, payments, supplierMap]);

  const currencies = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.currency))),
    [allRows]
  );

  const filteredRows = useMemo(
    () => allRows.filter((r) => r.currency === currencyFilter),
    [allRows, currencyFilter]
  );

  const sortedRows = useMemo(
    () =>
      [...filteredRows].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      ),
    [filteredRows]
  );

  const rowsWithBalance = useMemo(() => {
    let balance = 0;
    return sortedRows.map((row) => {
      balance = balance + row.debit - row.credit;
      return { ...row, runningBalance: balance };
    });
  }, [sortedRows]);

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-3">General Ledger (Grand Livre)</h3>
      <div className="mb-3">
        <select
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          {currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[980px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Reference</th>
              <th className="py-2 pr-3">Supplier</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">Debit</th>
              <th className="py-2 pr-3">Credit</th>
              <th className="py-2 pr-3">Running Balance</th>
            </tr>
          </thead>
          <tbody>
            {rowsWithBalance.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-4 text-gray-500">
                  No ledger entries yet.
                </td>
              </tr>
            ) : (
              rowsWithBalance.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-gray-100 ${
                    row.type === "PAYMENT"
                      ? "text-emerald-700"
                      : row.type === "REVERSAL"
                        ? "text-gray-500 bg-gray-50"
                        : "text-gray-800"
                  }`}
                >
                  <td className="py-2 pr-3">{row.date}</td>
                  <td className="py-2 pr-3">{row.type}</td>
                  <td className="py-2 pr-3">{row.reference}</td>
                  <td className="py-2 pr-3">{row.supplierName}</td>
                  <td className="py-2 pr-3">{row.currency}</td>
                  <td className="py-2 pr-3">{row.debit.toLocaleString()}</td>
                  <td className="py-2 pr-3">{row.credit.toLocaleString()}</td>
                  <td className="py-2 pr-3 font-medium">{row.runningBalance.toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
