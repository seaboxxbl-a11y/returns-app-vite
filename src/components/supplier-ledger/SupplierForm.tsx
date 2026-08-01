import { useState } from "react";

export type SupplierFormValues = {
  name: string;
  country: string;
  category: string;
  defaultCurrency: string;
  defaultCreditDays: string;
  bankName: string;
  accountNumber: string;
  ibanSwift: string;
  beneficiaryName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
};

type SupplierFormProps = {
  onSubmit: (values: SupplierFormValues) => void;
  onCancel: () => void;
};

const initialValues: SupplierFormValues = {
  name: "",
  country: "",
  category: "",
  defaultCurrency: "MUR",
  defaultCreditDays: "30",
  bankName: "",
  accountNumber: "",
  ibanSwift: "",
  beneficiaryName: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
};

export default function SupplierForm({ onSubmit, onCancel }: SupplierFormProps) {
  const [values, setValues] = useState<SupplierFormValues>(initialValues);

  const setField = <K extends keyof SupplierFormValues>(
    key: K,
    value: SupplierFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const supplierId = `SUP-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;
        console.log("New supplier (UI mock):", {
          id: supplierId,
          ...values,
        });
        onSubmit(values);
        setValues(initialValues);
      }}
      className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 space-y-4"
    >
      <h3 className="text-lg font-semibold text-gray-900">Create New Supplier</h3>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-700">Core Info</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Supplier Name</label>
            <input
              value={values.name}
              onChange={(e) => setField("name", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Supplier name"
              required
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Country</label>
            <input
              value={values.country}
              onChange={(e) => setField("country", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Country"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Category</label>
            <input
              value={values.category}
              onChange={(e) => setField("category", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Optional category"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-700">Financial Info</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Default Currency
            </label>
            <select
              value={values.defaultCurrency}
              onChange={(e) => setField("defaultCurrency", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="CHF">CHF</option>
              <option value="MUR">MUR</option>
            </select>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Default Credit Days
            </label>
            <input
              type="number"
              min={0}
              value={values.defaultCreditDays}
              onChange={(e) => setField("defaultCreditDays", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="30"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-700">Bank Info</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-gray-600 mb-1">Bank Name</label>
            <input
              value={values.bankName}
              onChange={(e) => setField("bankName", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Bank name"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Account Number</label>
            <input
              value={values.accountNumber}
              onChange={(e) => setField("accountNumber", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Account number"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">IBAN / SWIFT</label>
            <input
              value={values.ibanSwift}
              onChange={(e) => setField("ibanSwift", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="IBAN or SWIFT"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">Beneficiary Name</label>
            <input
              value={values.beneficiaryName}
              onChange={(e) => setField("beneficiaryName", e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
              placeholder="Beneficiary name"
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-700">Contact Info</h4>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Email</label>
          <input
            type="email"
            value={values.email}
            onChange={(e) => setField("email", e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            placeholder="supplier@email.com"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Phone</label>
          <input
            value={values.phone}
            onChange={(e) => setField("phone", e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            placeholder="Phone number"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm text-gray-600 mb-1">Address</label>
        <textarea
          value={values.address}
          onChange={(e) => setField("address", e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          rows={2}
        />
      </div>

      <div>
        <label className="block text-sm text-gray-600 mb-1">Notes</label>
        <textarea
          value={values.notes}
          onChange={(e) => setField("notes", e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          rows={3}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Create Supplier
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
