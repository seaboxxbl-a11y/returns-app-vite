export {
  detectDuplicateCustomers,
  detectDuplicateSuppliers,
  detectDuplicateProducts,
  detectDuplicateInvoices,
  detectDuplicatePayments,
  detectDuplicateStock,
  type DedupeHit,
} from "./detectors";

export { resolveDuplicates } from "./duplicateResolver";
export { detectEntityChanges } from "./changeDetector";
