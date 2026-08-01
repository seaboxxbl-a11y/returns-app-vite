import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { auth } from "../../firebase/firebaseConfig";
import { collection, getDocs, serverTimestamp } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import DocumentForm, {
  type DocumentFormValues,
} from "../../components/supplier-ledger/DocumentForm";
import AgingReportTable from "../../components/supplier-ledger/AgingReportTable";
import DocumentTable from "../../components/supplier-ledger/DocumentTable";
import GeneralLedgerTable from "../../components/supplier-ledger/GeneralLedgerTable";
import GlobalDashboard from "../../components/supplier-ledger/GlobalDashboard";
import PaymentAllocation, {
  type AllocationInvoiceRow,
  type PaymentAllocationRow,
} from "../../components/supplier-ledger/PaymentAllocation";
import PaymentMatchingPanel from "../../components/supplier-ledger/PaymentMatchingPanel";
import PaymentForm, {
  type PaymentFormValues,
} from "../../components/supplier-ledger/PaymentForm";
import PaymentsLedgerTable from "../../components/supplier-ledger/PaymentsLedgerTable";
import SupplierDashboard from "../../components/supplier-ledger/SupplierDashboard";
import StatementOfAccountTable from "../../components/supplier-ledger/StatementOfAccountTable";
import SupplierForm, {
  type SupplierFormValues,
} from "../../components/supplier-ledger/SupplierForm";
import SupplierTable from "../../components/supplier-ledger/SupplierTable";
import { getSupplierLedgerPermissions } from "../../services/permissionService";
import RouteFallback from "../../ui/components/RouteFallback";

type SupplierRecord = {
  id: string;
  name: string;
  category: string;
  defaultCurrency?: string;
  currency: string;
  creditDays: string;
  createdAt: unknown;
};

type DocumentRecord = DocumentFormValues & {
  id: string;
  supplierId: string;
  supplierName: string;
};

type PaymentRecord = {
  id: string;
  reference: string;
  date: string;
  bank: PaymentFormValues["bank"];
  currency: PaymentFormValues["currency"];
  exchangeRateAtPayment: number;
  totalAmount: number;
  allocations: PaymentAllocationRow[];
  remainingAmount: number;
  notes: string;
  status: "ACTIVE" | "REVERSED";
  reversedFromPaymentId?: string;
  createdAt: string;
  createdBy: string;
};

const initialDocs: DocumentRecord[] = [
  {
    id: "doc-1",
    supplierId: "sup-1",
    supplierName: "Global Wine Imports",
    type: "INVOICE",
    invoiceNumber: "INV-1089",
    date: "2026-04-01",
    notes: "",
    creditDaysOverride: "",
    dueDate: "2026-05-15",
    currency: "EUR",
    amount: 600000,
    paid: 390000,
    exchangeRateAtInvoice: 1,
    status: "Partial",
    balance: 210000,
  },
  {
    id: "doc-2",
    supplierId: "sup-2",
    supplierName: "Island Packaging Ltd",
    type: "CREDIT_NOTE",
    invoiceNumber: "CN-0041",
    date: "2026-04-10",
    notes: "",
    creditDaysOverride: "",
    dueDate: "2026-04-20",
    currency: "MUR",
    amount: 35000,
    paid: 35000,
    exchangeRateAtInvoice: 1,
    status: "Paid",
    balance: 0,
  },
  {
    id: "doc-3",
    supplierId: "sup-1",
    supplierName: "Global Wine Imports",
    type: "INVOICE",
    invoiceNumber: "INV-1094",
    date: "2026-03-10",
    notes: "",
    creditDaysOverride: "",
    dueDate: "2026-03-31",
    currency: "EUR",
    amount: 450000,
    paid: 0,
    exchangeRateAtInvoice: 1,
    status: "Overdue",
    balance: 450000,
  },
];

export default function SupplierLedgerPage() {
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>(initialDocs);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [showCreditNoteForm, setShowCreditNoteForm] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showMatchingPanel, setShowMatchingPanel] = useState(false);
  const [pendingPayment, setPendingPayment] = useState<PaymentFormValues | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("");
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAccess = async () => {
      const allowedEmails = await getSupplierLedgerPermissions();
      const userEmail = auth.currentUser?.email;
      setHasAccess(allowedEmails.includes(String(userEmail || "")));
    };

    void checkAccess();
  }, []);

  useEffect(() => {
    const fetchSuppliers = async () => {
      const snapshot = await getDocs(collection(db, "suppliers"));
      const data = snapshot.docs.map((docSnap) => {
        console.log("SUPPLIER RAW:", docSnap.data());
        const raw = docSnap.data() as Partial<{
          name: string;
          category: string;
          currency: string;
          creditDays: string | number;
          defaultCurrency: string;
          defaultCreditDays: string | number;
          createdAt: unknown;
        }>;

        return {
          id: docSnap.id,
          name: docSnap.data().name || "Unknown supplier",
          category: raw.category || "",
          currency: raw.currency || raw.defaultCurrency || "MUR",
          creditDays: String(raw.creditDays ?? raw.defaultCreditDays ?? ""),
          createdAt: raw.createdAt ?? null,
        } as SupplierRecord;
      });
      setSuppliers(data);
    };

    void fetchSuppliers();
  }, []);

  const kpis = useMemo(() => {
    const outstanding = documents.reduce((sum, d) => sum + d.balance, 0);
    const overdue = documents
      .filter((d) => d.status === "Overdue")
      .reduce((sum, d) => sum + d.balance, 0);
    const dueThisMonth = documents
      .filter((d) => {
        if (!d.dueDate) return false;
        const due = new Date(`${d.dueDate}T00:00:00`);
        const now = new Date();
        return (
          due.getFullYear() === now.getFullYear() &&
          due.getMonth() === now.getMonth()
        );
      })
      .reduce((sum, d) => sum + d.balance, 0);
    const unallocated = documents
      .filter((d) => d.status === "Partial")
      .reduce((sum, d) => sum + d.balance, 0);
    return { outstanding, overdue, dueThisMonth, unallocated };
  }, [documents]);

  const allocationInvoices: AllocationInvoiceRow[] = documents
    .filter((d) => d.type === "INVOICE")
    .map((d) => ({
      invoiceId: d.id,
      supplierId: d.supplierId,
      supplierName: d.supplierName,
      invoiceNo: d.invoiceNumber,
      currency: d.currency,
      balance: d.balance,
    }));

  const resolveStatus = (paid: number, balance: number, dueDate: string) => {
    if (balance === 0) return "Paid" as const;
    if (paid > 0) return "Partial" as const;
    if (dueDate && new Date().getTime() > new Date(`${dueDate}T23:59:59`).getTime()) {
      return "Overdue" as const;
    }
    return "Unpaid" as const;
  };

  const reloadSupplierData = async () => {
    setDocuments((prev) => [...prev]);
    setPayments((prev) => [...prev]);
  };

  const applyAllocationsToDocuments = (
    allocations: PaymentAllocationRow[],
    paymentCurrency: PaymentFormValues["currency"]
  ) => {
    setDocuments((prev) =>
      prev.map((doc) => {
        const allocation = allocations.find((a) => a.invoiceId === doc.id);
        if (!allocation || doc.currency !== paymentCurrency) {
          return doc;
        }
        const nextPaid = Number((doc.paid + allocation.allocatedAmount).toFixed(2));
        const nextBalance = Number((doc.amount - nextPaid).toFixed(2));
        return {
          ...doc,
          paid: nextPaid,
          balance: nextBalance,
          status: resolveStatus(nextPaid, nextBalance, doc.dueDate),
        };
      })
    );
  };

  const reversePayment = (payment: PaymentRecord) => {
    const reversal: PaymentRecord = {
      ...payment,
      id: `PAY-REV-${Date.now()}`,
      reference: `REV-${payment.reference}`,
      allocations: payment.allocations.map((a) => ({
        ...a,
        allocatedAmount: -a.allocatedAmount,
      })),
      totalAmount: -payment.totalAmount,
      remainingAmount: -payment.remainingAmount,
      status: "REVERSED",
      reversedFromPaymentId: payment.id,
      createdAt: new Date().toISOString(),
      createdBy: "system",
    };

    applyAllocationsToDocuments(reversal.allocations, reversal.currency);
    setPayments((prev) => [...prev, reversal]);
  };

  const getFxForInvoice = (invoiceId: string, invoiceRate: number) => {
    const allocationsForInvoice = payments.flatMap((payment) =>
      payment.allocations
        .filter((allocation) => allocation.invoiceId === invoiceId)
        .map((allocation) => ({
          allocatedAmount: allocation.allocatedAmount,
          paymentRate: payment.exchangeRateAtPayment,
        }))
    );

    const paidPortionAtInvoiceRate = allocationsForInvoice.reduce(
      (sum, row) => sum + row.allocatedAmount * (invoiceRate || 1),
      0
    );
    const paidValueAtPayment = allocationsForInvoice.reduce(
      (sum, row) => sum + row.allocatedAmount * (row.paymentRate || 1),
      0
    );
    const avgPaymentRate =
      allocationsForInvoice.length > 0
        ? allocationsForInvoice.reduce((sum, row) => sum + row.paymentRate, 0) /
          allocationsForInvoice.length
        : undefined;
    const fxDifference = paidValueAtPayment - paidPortionAtInvoiceRate;

    return { avgPaymentRate, fxDifference };
  };

  if (hasAccess === null) {
    return <RouteFallback label="Loading supplier ledger…" />;
  }

  if (!hasAccess) {
    return (
      <div className="sbx-ops">
        <div className="sbx-ops-inner">
          <div className="sbx-banner sbx-banner--error" role="alert">
            You do not have access to this section.
          </div>
          <Link to="/" className="sbx-btn sbx-btn--secondary w-fit">
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="sbx-ops sbx-ops-wide sbx-fade-in">
      <div className="sbx-ops-inner">
        <div className="sbx-header sbx-card--static">
          <div>
            <p className="sbx-eyebrow">Accounting</p>
            <h1 className="sbx-title">Supplier Ledger</h1>
            <p className="sbx-subtitle">
              Suppliers, invoices, payments and aging
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowSupplierForm((v) => !v)}
              className="sbx-btn sbx-btn--primary"
            >
              + New Supplier
            </button>
            <button
              type="button"
              onClick={() => setShowInvoiceForm((v) => !v)}
              className="sbx-btn sbx-btn--primary"
            >
              + New Invoice
            </button>
            <button
              type="button"
              onClick={() => setShowCreditNoteForm((v) => !v)}
              className="sbx-btn sbx-btn--primary"
            >
              + Credit Note
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPaymentForm((v) => !v);
                setPendingPayment(null);
              }}
              className="sbx-btn sbx-btn--primary"
            >
              + New Payment
            </button>
            <Link to="/" className="sbx-btn sbx-btn--secondary">
              Back
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <p className="text-xs uppercase text-gray-500 tracking-wide">Outstanding</p>
            <p className="text-xl font-semibold text-gray-900 mt-2">
              Rs {kpis.outstanding.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <p className="text-xs uppercase text-gray-500 tracking-wide">Overdue</p>
            <p className="text-xl font-semibold text-rose-700 mt-2">
              Rs {kpis.overdue.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <p className="text-xs uppercase text-gray-500 tracking-wide">Due This Month</p>
            <p className="text-xl font-semibold text-amber-700 mt-2">
              Rs {kpis.dueThisMonth.toLocaleString()}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <p className="text-xs uppercase text-gray-500 tracking-wide">Unallocated</p>
            <p className="text-xl font-semibold text-blue-700 mt-2">
              Rs {kpis.unallocated.toLocaleString()}
            </p>
          </div>
        </div>

        {showSupplierForm && (
          <SupplierForm
            onSubmit={(values) => {
              const generatedId = `SUP-${String(suppliers.length + 1).padStart(4, "0")}`;
              const next: SupplierRecord = {
                id: generatedId.toLowerCase(),
                name: values.name,
                category: values.category,
                currency: values.defaultCurrency,
                creditDays: values.defaultCreditDays,
                createdAt: serverTimestamp(),
              };
              setSuppliers((prev) => [next, ...prev]);
              setShowSupplierForm(false);
            }}
            onCancel={() => setShowSupplierForm(false)}
          />
        )}

        {showInvoiceForm && (
          <DocumentForm
            actionLabel="invoice"
            onSubmit={(values) => {
              const supplierName = suppliers[0]?.name || "Unknown supplier";
              const supplierId = suppliers[0]?.id || "";
              const next: DocumentRecord = {
                ...values,
                id: `doc-${Date.now()}`,
                supplierId,
                supplierName,
              };
              setDocuments((prev) => [next, ...prev]);
              setShowInvoiceForm(false);
            }}
            onCancel={() => setShowInvoiceForm(false)}
            defaultCurrency={
              suppliers[0]?.defaultCurrency || suppliers[0]?.currency || "MUR"
            }
          />
        )}

        {showCreditNoteForm && (
          <DocumentForm
            actionLabel="credit"
            onSubmit={(values) => {
              const supplierName = suppliers[0]?.name || "Unknown supplier";
              const supplierId = suppliers[0]?.id || "";
              const next: DocumentRecord = {
                ...values,
                id: `doc-${Date.now()}`,
                supplierId,
                supplierName,
              };
              setDocuments((prev) => [next, ...prev]);
              setShowCreditNoteForm(false);
            }}
            onCancel={() => setShowCreditNoteForm(false)}
            defaultCurrency={
              suppliers[0]?.defaultCurrency || suppliers[0]?.currency || "MUR"
            }
          />
        )}

        {showPaymentForm && !pendingPayment && (
          <PaymentForm
            onContinue={(values) => {
              setPendingPayment(values);
            }}
            onCancel={() => {
              setShowPaymentForm(false);
              setPendingPayment(null);
            }}
          />
        )}

        {showPaymentForm && pendingPayment && (
          <PaymentAllocation
            invoices={allocationInvoices}
            totalAmount={pendingPayment.totalAmount}
            currency={pendingPayment.currency}
            onBack={() => setPendingPayment(null)}
            onSubmit={(allocations) => {
              const allocatedTotal = allocations.reduce(
                (sum, row) => sum + row.allocatedAmount,
                0
              );
              const remainingAmount = Number(
                (pendingPayment.totalAmount - allocatedTotal).toFixed(2)
              );
              const paymentId = `PAY-${String(payments.length + 1).padStart(4, "0")}`;
              const nextPayment: PaymentRecord = {
                id: paymentId,
                reference: pendingPayment.reference,
                date: pendingPayment.date,
                bank: pendingPayment.bank,
                currency: pendingPayment.currency,
                exchangeRateAtPayment: pendingPayment.exchangeRateAtPayment,
                totalAmount: pendingPayment.totalAmount,
                allocations,
                remainingAmount,
                notes: pendingPayment.notes,
                status: "ACTIVE",
                createdAt: new Date().toISOString(),
                createdBy: "system",
              };
              applyAllocationsToDocuments(allocations, pendingPayment.currency);
              setPayments((prev) => [nextPayment, ...prev]);
              setPendingPayment(null);
              setShowPaymentForm(false);
            }}
          />
        )}

        <DocumentTable
          rows={documents.map((d) => {
            const fx = getFxForInvoice(
              d.id,
              Number(d.exchangeRateAtInvoice || 1)
            );
            const paymentHistory = payments.flatMap((p) =>
              p.allocations
                .filter((a) => a.invoiceId === d.id)
                .map((a) => ({
                  paymentId: p.id,
                  paymentDate: p.date,
                  paymentCurrency: p.currency,
                  allocatedAmount: a.allocatedAmount,
                  rateAtPayment: p.exchangeRateAtPayment,
                  valueAtPayment: a.allocatedAmount * p.exchangeRateAtPayment,
                  notes: p.notes,
                }))
            );
            return {
              id: d.id,
              invoiceNumber: d.invoiceNumber,
              type: d.type,
              date: d.date,
              dueDate: d.dueDate,
              currency: d.currency,
              amount: Number(d.amount || 0),
              paid: Number(d.paid || 0),
              balance: Number(d.balance || 0),
              rateAtInvoice: Number(d.exchangeRateAtInvoice || 1),
              rateAtPayment: fx.avgPaymentRate,
              fxDifference: fx.fxDifference,
              paymentHistory,
              status: d.status,
            };
          })}
        />

        <SupplierTable
          suppliers={suppliers.map((s) => ({
            id: s.id,
            name: s.name,
            category: s.category,
            defaultCurrency: s.currency,
            defaultCreditDays: s.creditDays,
          }))}
        />

        {payments.length > 0 && (
          <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
            <h3 className="text-base font-semibold text-gray-900 mb-3">Payments (UI only)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[800px]">
                <thead>
                  <tr className="text-left text-gray-500 border-b border-gray-100">
                    <th className="py-2 pr-3">Payment ID</th>
                    <th className="py-2 pr-3">Reference</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Bank</th>
                    <th className="py-2 pr-3">Currency</th>
                    <th className="py-2 pr-3">Rate</th>
                    <th className="py-2 pr-3">Total</th>
                    <th className="py-2 pr-3">Remaining</th>
                    <th className="py-2 pr-3">Allocations</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr
                      key={p.id}
                      className={`border-b border-gray-100 hover:bg-gray-50/70 ${
                        p.status === "REVERSED" ? "opacity-60 bg-gray-50" : ""
                      }`}
                    >
                      <td className="py-2 pr-3 text-gray-800">{p.id}</td>
                      <td className="py-2 pr-3 text-gray-800">{p.reference}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.date}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.bank}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.currency}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.exchangeRateAtPayment}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.totalAmount.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.remainingAmount.toLocaleString()}</td>
                      <td className="py-2 pr-3 text-gray-700">{p.allocations.length}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${
                            p.status === "REVERSED"
                              ? "bg-gray-200 text-gray-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        {p.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => reversePayment(p)}
                            className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                          >
                            Reverse Payment
                          </button>
                        ) : (
                          <span className="text-xs text-gray-500">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <PaymentsLedgerTable
          payments={payments}
          suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
        />

        <GeneralLedgerTable
          invoices={documents.map((d) => ({
            id: d.id,
            date: d.date,
            invoiceNumber: d.invoiceNumber,
            supplierName: d.supplierName,
            currency: d.currency,
            amount: Number(d.amount || 0),
          }))}
          payments={payments}
          suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
        />

        <GlobalDashboard
          invoices={documents.map((d) => ({
            id: d.id,
            supplierId: d.supplierId,
            date: d.date,
            currency: d.currency,
            amount: Number(d.amount || 0),
          }))}
          payments={payments.map((p) => ({
            allocations: p.allocations,
          }))}
          suppliers={suppliers.map((s) => ({
            id: s.id,
            name: s.name,
              defaultCurrency: s.currency,
          }))}
        />

        <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-gray-900">Statement of Account</h3>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedSupplierId}
              onClick={() => setShowMatchingPanel((v) => !v)}
              className={`rounded-lg px-3 py-2 text-sm ${
                selectedSupplierId
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-gray-200 text-gray-500 cursor-not-allowed"
              }`}
            >
              Match Payments
            </button>
          </div>
        </div>

        {selectedSupplierId && showMatchingPanel && (
          <PaymentMatchingPanel
            selectedSupplierId={selectedSupplierId}
            invoices={documents.map((d) => ({
              id: d.id,
              supplierId: d.supplierId,
              invoiceNumber: d.invoiceNumber,
              date: d.date,
              amount: Number(d.amount || 0),
            }))}
            payments={payments.map((p) => ({
              id: p.id,
              reference: p.reference,
              date: p.date,
              totalAmount: p.totalAmount,
              status: p.status,
              allocations: p.allocations,
            }))}
            onSaved={async () => {
              setShowMatchingPanel(false);
              await reloadSupplierData();
            }}
            onClose={() => setShowMatchingPanel(false)}
          />
        )}

        {selectedSupplierId && (
          <SupplierDashboard
            invoices={documents.map((d) => ({
              id: d.id,
              supplierId: d.supplierId,
              type: d.type,
              date: d.date,
              currency: d.currency,
              amount: Number(d.amount || 0),
            }))}
            payments={payments.map((p) => ({
              date: p.date,
              allocations: p.allocations,
            }))}
            suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
            selectedSupplierId={selectedSupplierId}
          />
        )}

        {selectedSupplierId && (
          <StatementOfAccountTable
            invoices={documents.map((d) => ({
              id: d.id,
              date: d.date,
              invoiceNumber: d.invoiceNumber,
              supplierId: d.supplierId,
              supplierName: d.supplierName,
              currency: d.currency,
              amount: Number(d.amount || 0),
            }))}
            payments={payments.map((p) => ({
              id: p.id,
              date: p.date,
              reference: p.reference,
              status: p.status,
              allocations: p.allocations,
            }))}
            suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
            selectedSupplierId={selectedSupplierId}
          />
        )}

        {selectedSupplierId && (
          <AgingReportTable
            invoices={documents.map((d) => ({
              id: d.id,
              supplierId: d.supplierId,
              type: d.type,
              date: d.date,
              currency: d.currency,
              amount: Number(d.amount || 0),
            }))}
            payments={payments.map((p) => ({
              allocations: p.allocations,
            }))}
            suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
            selectedSupplierId={selectedSupplierId}
          />
        )}
      </div>
    </div>
  );
}
