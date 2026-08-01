import { useMemo, useState } from "react";

type InvoiceItem = {
  id: string;
  date: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  currency: string;
  amount: number;
};

type PaymentAllocationItem = {
  supplierId: string;
  allocatedAmount: number;
};

type PaymentItem = {
  id: string;
  date: string;
  reference: string;
  currency?: string;
  status: "ACTIVE" | "REVERSED";
  allocations: PaymentAllocationItem[];
};

type SupplierItem = {
  id: string;
  name: string;
};

type SoaRow = {
  id: string;
  date: string;
  reference: string;
  type: "INVOICE" | "PAYMENT" | "REVERSAL";
  debit: number;
  credit: number;
  balance: number;
};

type StatementOfAccountTableProps = {
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  suppliers: SupplierItem[];
  selectedSupplierId: string;
};

export default function StatementOfAccountTable({
  invoices,
  payments,
  suppliers,
  selectedSupplierId,
}: StatementOfAccountTableProps) {
  const [currencyFilter, setCurrencyFilter] = useState<string>("EUR");
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);

  const supplierName =
    suppliers.find((s) => s.id === selectedSupplierId)?.name || "Unknown Supplier";

  const currencies = useMemo(
    () =>
      Array.from(
        new Set([
          ...invoices.map((i) => i.currency),
          ...payments
            .map((p) => p.currency)
            .filter((c): c is string => typeof c === "string" && c.length > 0),
        ])
      ),
    [invoices, payments]
  );

  const filteredInvoices = useMemo(
    () =>
      invoices.filter(
        (i) =>
          i.supplierId === selectedSupplierId && i.currency === currencyFilter
      ),
    [invoices, selectedSupplierId, currencyFilter]
  );

  const filteredPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.currency === currencyFilter &&
          p.allocations.some((a) => a.supplierId === selectedSupplierId)
      ),
    [payments, selectedSupplierId, currencyFilter]
  );

  const allRows = useMemo(() => {
    const invoiceRows = filteredInvoices.map((inv) => ({
      id: `inv-${inv.id}`,
      date: inv.date,
      reference: inv.invoiceNumber,
      type: "INVOICE" as const,
      debit: inv.amount,
      credit: 0,
    }));

    const paymentRows = filteredPayments
      .map((payment) => {
        const allocatedForSupplier = payment.allocations
          .filter((a) => a.supplierId === selectedSupplierId)
          .reduce((sum, a) => sum + a.allocatedAmount, 0);
        const isReversal = payment.status === "REVERSED";
        return {
          id: `pay-${payment.id}`,
          date: payment.date,
          reference: payment.reference,
          type: isReversal ? ("REVERSAL" as const) : ("PAYMENT" as const),
          debit: isReversal ? Math.abs(allocatedForSupplier) : 0,
          credit: isReversal ? 0 : allocatedForSupplier,
        };
      });

    const sorted = [...invoiceRows, ...paymentRows].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    return sorted;
  }, [filteredInvoices, filteredPayments, selectedSupplierId]);

  const isBeforeRange = (date: string) =>
    fromDate && new Date(date) < new Date(fromDate);

  const isInRange = (date: string) =>
    (!fromDate || new Date(date) >= new Date(fromDate)) &&
    (!toDate || new Date(date) <= new Date(toDate));

  const openingBalance = useMemo(
    () =>
      allRows
        .filter((r) => isBeforeRange(r.date))
        .reduce((sum, r) => sum + r.debit - r.credit, 0),
    [allRows, fromDate]
  );

  const displayRows = useMemo(
    () => allRows.filter((r) => isInRange(r.date)),
    [allRows, fromDate, toDate]
  );

  const rows = useMemo(() => {
    let balance = openingBalance;
    return displayRows.map((row) => {
      balance = balance + row.debit - row.credit;
      return { ...row, balance };
    });
  }, [displayRows, openingBalance]);

  const closingBalance = rows.length > 0 ? rows[rows.length - 1].balance : openingBalance;

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }

            #soa-print-area,
            #soa-print-area * {
              visibility: visible;
            }

            #soa-print-area {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }

            body {
              margin: 0;
            }

            table {
              width: 100%;
              border-collapse: collapse;
            }

            th, td {
              border: 1px solid #000;
              padding: 6px;
            }

            .soa-print-number {
              text-align: right;
            }
          }
        `}
      </style>
      <div className="mb-3">
        <h3 className="text-base font-semibold text-gray-900">Statement of Account</h3>
        <div className="mt-2 text-sm text-gray-600 grid grid-cols-1 md:grid-cols-4 gap-2">
          <p>
            Supplier: <span className="font-medium text-gray-800">{supplierName}</span>
          </p>
          <p>
            Currency: <span className="font-medium text-gray-800">{currencyFilter}</span>
          </p>
          <p>
            Opening Balance:{" "}
            <span className="font-medium text-gray-800">
              {openingBalance.toLocaleString()}
            </span>
          </p>
          <p>
            Closing Balance:{" "}
            <span className="font-medium text-gray-800">
              {closingBalance.toLocaleString()}
            </span>
          </p>
        </div>
      </div>

      <div className="mb-3 no-print">
        <div className="flex flex-wrap gap-2">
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
          <input
            type="date"
            value={fromDate ?? ""}
            onChange={(e) => setFromDate(e.target.value || null)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={toDate ?? ""}
            onChange={(e) => setToDate(e.target.value || null)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div id="soa-print-area">
        <div className="mb-3">
          <h3 className="text-base font-semibold text-gray-900">Statement of Account</h3>
          <div className="mt-2 text-sm text-gray-700 grid grid-cols-1 md:grid-cols-5 gap-2">
            <p>
              Supplier: <span className="font-semibold">{supplierName}</span>
            </p>
            <p>
              Currency: <span className="font-semibold">{currencyFilter}</span>
            </p>
            <p>
              Opening Balance:{" "}
              <span className="font-semibold">{openingBalance.toLocaleString()}</span>
            </p>
            <p>
              Closing Balance:{" "}
              <span className="font-semibold">{closingBalance.toLocaleString()}</span>
            </p>
            <p>
              Date Range:{" "}
              <span className="font-semibold">
                {fromDate || "Start"} - {toDate || "End"}
              </span>
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-left text-gray-500 border-b border-gray-100">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3 text-right">Debit</th>
                <th className="py-2 pr-3 text-right">Credit</th>
                <th className="py-2 pr-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-gray-500">
                    No transactions for this supplier yet.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50/70">
                    <td className="py-2 pr-3 text-gray-700">{row.date}</td>
                    <td className="py-2 pr-3 text-gray-800">{row.reference}</td>
                    <td className="py-2 pr-3 text-gray-700">{row.type}</td>
                    <td className="py-2 pr-3 text-gray-700 text-right soa-print-number">
                      {row.debit.toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 text-gray-700 text-right soa-print-number">
                      {row.credit.toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 font-medium text-gray-800 text-right soa-print-number">
                      {row.balance.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="soa-print-footer">
          Closing Balance: {closingBalance.toLocaleString()}
        </div>
      </div>
    </div>
  );
}
