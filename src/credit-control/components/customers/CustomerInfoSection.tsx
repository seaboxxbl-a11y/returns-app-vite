import {
  formatCustomerFieldValue,
  formatCustomerLastUpdated,
} from "../../utils/formatCustomerDisplay";

const KNOWN_LABELS: Record<string, string> = {
  clientCode: "Client Code",
  customerName: "Customer Name",
  category: "Category",
  salesperson: "Salesperson",
  prenom: "Prenom",
  lastUpdated: "Last Updated",
};

const PRIMARY_ORDER = [
  "clientCode",
  "customerName",
  "category",
  "salesperson",
  "prenom",
  "lastUpdated",
] as const;

type CustomerInfoSectionProps = {
  fields: Record<string, unknown>;
  documentId: string;
};

function displayValue(key: string, value: unknown): string {
  if (key === "lastUpdated") {
    if (typeof value === "string" || typeof value === "number" || value == null) {
      return formatCustomerLastUpdated(value as string | number | null);
    }
  }
  return formatCustomerFieldValue(value);
}

/**
 * Read-only customer information from the Firestore document fields.
 */
export default function CustomerInfoSection({
  fields,
  documentId,
}: CustomerInfoSectionProps) {
  const primary = PRIMARY_ORDER;
  const extraKeys = Object.keys(fields)
    .filter((k) => !(PRIMARY_ORDER as readonly string[]).includes(k))
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">
        Customer Information
      </h2>
      <p className="mt-1 text-xs text-gray-400">Document id: {documentId}</p>
      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {primary.map((key) => (
          <div key={key}>
            <dt className="text-sm text-gray-500">
              {KNOWN_LABELS[key] ?? key}
            </dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900 break-words">
              {displayValue(key, fields[key])}
            </dd>
          </div>
        ))}
        {extraKeys.map((key) => (
          <div key={key}>
            <dt className="text-sm text-gray-500">{key}</dt>
            <dd className="mt-0.5 text-sm font-medium text-gray-900 break-words">
              {displayValue(key, fields[key])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
