import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import DocumentForm, {
  type DocumentFormValues,
} from "../../components/supplier-ledger/DocumentForm";
import DocumentTable from "../../components/supplier-ledger/DocumentTable";

type SupplierDetail = {
  id: string;
  name: string;
  defaultCurrency: string;
  defaultCreditTerms: string;
  contact: string;
  bankDetails: string;
};

type SupplierDocument = {
  id: string;
  invoiceNumber: string;
  type: "INVOICE" | "CREDIT_NOTE";
  date: string;
  dueDate: string;
  currency: string;
  amount: number;
  paid: number;
  balance: number;
  exchangeRateAtInvoice: number;
  status: "Paid" | "Partial" | "Unpaid" | "Overdue";
  notes: string;
};

const mockDocuments: Record<string, SupplierDocument[]> = {
  "sup-1": [
    {
      id: "d-1",
      invoiceNumber: "INV-1089",
      type: "INVOICE",
      date: "2026-04-01",
      dueDate: "2026-05-20",
      currency: "EUR",
      amount: 12000,
      paid: 8000,
      balance: 4000,
      exchangeRateAtInvoice: 1,
      status: "Partial",
      notes: "",
    },
    {
      id: "d-2",
      invoiceNumber: "INV-1094",
      type: "INVOICE",
      date: "2026-03-10",
      dueDate: "2026-03-31",
      currency: "EUR",
      amount: 9000,
      paid: 0,
      balance: 9000,
      exchangeRateAtInvoice: 1,
      status: "Overdue",
      notes: "",
    },
    {
      id: "d-3",
      invoiceNumber: "CN-0041",
      type: "CREDIT_NOTE",
      date: "2026-04-12",
      dueDate: "-",
      currency: "EUR",
      amount: 1500,
      paid: 1500,
      balance: 0,
      exchangeRateAtInvoice: 1,
      status: "Paid",
      notes: "",
    },
  ],
  "sup-2": [
    {
      id: "d-4",
      invoiceNumber: "INV-3021",
      type: "INVOICE",
      date: "2026-04-18",
      dueDate: "2026-05-18",
      currency: "MUR",
      amount: 65000,
      paid: 0,
      balance: 65000,
      exchangeRateAtInvoice: 1,
      status: "Unpaid",
      notes: "",
    },
  ],
};

export default function SupplierDetailPage() {
  const { id } = useParams();
  const [suppliers, setSuppliers] = useState<SupplierDetail[]>([]);

  useEffect(() => {
    const fetchSuppliers = async () => {
      const snapshot = await getDocs(collection(db, "suppliers"));
      const data = snapshot.docs.map((docSnap) => {
        console.log("SUPPLIER RAW:", docSnap.data());
        const raw = docSnap.data() as Partial<{
          name: string;
          currency: string;
          defaultCurrency: string;
          creditDays: string | number;
          defaultCreditDays: string | number;
          contact: string;
          email: string;
          bankDetails: string;
          bankName: string;
        }>;

        return {
          id: docSnap.id,
          name: docSnap.data().name || "Unknown supplier",
          defaultCurrency: raw.currency || raw.defaultCurrency || "EUR",
          defaultCreditTerms: `${String(raw.creditDays ?? raw.defaultCreditDays ?? "30")} days`,
          contact: raw.contact || raw.email || "contact@example.com",
          bankDetails: raw.bankDetails || raw.bankName || "Bank details pending",
        } as SupplierDetail;
      });
      setSuppliers(data);
    };

    void fetchSuppliers();
  }, []);

  const supplier = suppliers.find((s) => s.id === id);

  if (!supplier) {
    return <div>Supplier not found</div>;
  }

  const [invoices, setInvoices] = useState<SupplierDocument[]>(
    mockDocuments[supplier.id] ?? []
  );
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);

  return (
    <div className="sbx-ops sbx-ops-wide sbx-fade-in">
      <div className="sbx-ops-inner">
        <div className="sbx-header sbx-card--static">
          <div>
            <p className="sbx-eyebrow">Supplier Ledger</p>
            <h1 className="sbx-title">{supplier.name}</h1>
            <div className="mt-2 space-y-1 text-sm text-slate-600">
              <p>
                Default Currency:{" "}
                <span className="font-medium">{supplier.defaultCurrency}</span>
              </p>
              <p>
                Default Credit Terms:{" "}
                <span className="font-medium">{supplier.defaultCreditTerms}</span>
              </p>
              <p>Contact: {supplier.contact}</p>
              <p>Bank: {supplier.bankDetails}</p>
            </div>
          </div>
          <Link to="/supplier-ledger" className="sbx-btn sbx-btn--secondary w-fit">
            Back to Supplier Ledger
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sbx-card sbx-card--static py-4">
            <p className="sbx-eyebrow">Outstanding</p>
            <p className="mt-2 text-xl font-semibold text-slate-900">Rs 412,000</p>
          </div>
          <div className="sbx-card sbx-card--static py-4">
            <p className="sbx-eyebrow">Overdue</p>
            <p className="mt-2 text-xl font-semibold text-rose-700">Rs 95,000</p>
          </div>
          <div className="sbx-card sbx-card--static py-4">
            <p className="sbx-eyebrow">Due This Month</p>
            <p className="mt-2 text-xl font-semibold text-amber-700">Rs 210,000</p>
          </div>
          <div className="sbx-card sbx-card--static py-4">
            <p className="sbx-eyebrow">Credit Notes Available</p>
            <p className="mt-2 text-xl font-semibold text-blue-700">Rs 48,500</p>
          </div>
        </div>

        <div className="sbx-card">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Documents</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowInvoiceForm((v) => !v)}
                className="sbx-btn sbx-btn--primary"
              >
                + New Invoice
              </button>
              <button type="button" className="sbx-btn sbx-btn--primary">
                + Credit Note
              </button>
            </div>
          </div>

          {showInvoiceForm && (
            <div className="mb-4">
              <DocumentForm
                actionLabel="invoice"
                defaultCurrency={supplier.defaultCurrency}
                onSubmit={(values: DocumentFormValues) => {
                  const nextInvoice: SupplierDocument = {
                    id: `inv-${Date.now()}`,
                    ...values,
                    type: "INVOICE",
                  };
                  setInvoices((prev) => [nextInvoice, ...prev]);
                  setShowInvoiceForm(false);
                }}
                onCancel={() => setShowInvoiceForm(false)}
              />
            </div>
          )}

          <DocumentTable rows={invoices} />
        </div>
      </div>
    </div>
  );
}
