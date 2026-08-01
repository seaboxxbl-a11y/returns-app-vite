import { useNavigate } from "react-router-dom";

type SupplierItem = {
  id: string;
  name: string;
  category?: string;
  defaultCurrency: string;
  defaultCreditDays: string;
};

type SupplierTableProps = {
  suppliers: SupplierItem[];
};

export default function SupplierTable({ suppliers }: SupplierTableProps) {
  const navigate = useNavigate();

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-3">Suppliers</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Name</th>
              <th className="py-2 pr-3">Category</th>
              <th className="py-2 pr-3">Default Currency</th>
              <th className="py-2 pr-3">Credit Days</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-4 text-gray-500">
                  No suppliers yet.
                </td>
              </tr>
            ) : (
              suppliers.map((s) => (
                <tr
                  key={s.id}
                  className="border-b border-gray-100 hover:bg-gray-50/70 cursor-pointer"
                  onClick={() => navigate(`/supplier-ledger/${s.id}`)}
                >
                  <td className="py-2 pr-3 text-gray-900">{s.name}</td>
                  <td className="py-2 pr-3">
                    <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                      {s.category || "-"}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-gray-700">{s.defaultCurrency}</td>
                  <td className="py-2 pr-3 text-gray-700">{s.defaultCreditDays || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
