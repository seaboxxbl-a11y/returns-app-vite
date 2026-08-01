export type PreviewStatistics = {
  rows: number;
  rowsIgnored: number;
  uniqueInvoices: number;
  uniqueCustomers: number;
  uniqueProducts: number;
  uniqueSuppliers: number;
  uniqueBrands: number;
  uniqueCollections: number;
  uniqueSalespersons: number;
  earliestDate: string | null;
  latestDate: string | null;
};
