/**
 * Customer 360 export via Universal Export Engine (Sprint A14).
 */

import {
  ExportType,
  prepareExport,
  type ExportResult,
  type ExportType as ExportTypeValue,
} from "../../export";
import type { Customer360Bundle } from "../models/Customer360Types";
import { formatDate, formatMoney } from "../utils/format";

export async function exportCustomer360(
  bundle: Customer360Bundle,
  type: ExportTypeValue = ExportType.PDF
): Promise<ExportResult> {
  const p = bundle.profile;
  const f = bundle.financial;

  return prepareExport(
    {
      type,
      meta: {
        title: `Customer 360 — ${p.customerName}`,
        subtitle: `${p.customerCode} · ${p.accountStatus}`,
        templateId: "analyticsReport",
        orientation: "landscape",
        showSummary: true,
        generatedAt: new Date().toISOString(),
        generatedBy: "Customer 360",
      },
      sheets: [
        {
          name: "Profile",
          columns: [
            { id: "field", label: "Field", format: "text" },
            { id: "value", label: "Value", format: "text" },
          ],
          rows: [
            { field: "Customer", value: p.customerName },
            { field: "Code", value: p.customerCode },
            { field: "Sales Rep", value: p.salesRepresentative },
            { field: "Credit Limit", value: formatMoney(p.creditLimit) },
            { field: "Outstanding", value: formatMoney(p.outstandingBalance) },
            { field: "Status", value: p.accountStatus },
            { field: "Email", value: p.email ?? "" },
            { field: "Phone", value: p.phone ?? "" },
          ],
        },
        {
          name: "Invoices",
          columns: [
            { id: "invoiceNumber", label: "Invoice", format: "text" },
            { id: "invoiceDate", label: "Date", format: "text" },
            { id: "dueDate", label: "Due", format: "text" },
            { id: "amount", label: "Amount", format: "currency" },
            { id: "balance", label: "Balance", format: "currency" },
            { id: "status", label: "Status", format: "text" },
          ],
          rows: bundle.invoices.map((i) => ({
            ...i,
            invoiceDate: formatDate(i.invoiceDate),
            dueDate: formatDate(i.dueDate),
          })),
        },
        {
          name: "Payments",
          columns: [
            { id: "paymentId", label: "Payment", format: "text" },
            { id: "receiptNumber", label: "Receipt", format: "text" },
            { id: "method", label: "Method", format: "text" },
            { id: "amount", label: "Amount", format: "currency" },
            { id: "collector", label: "Collector", format: "text" },
            { id: "paymentDate", label: "Date", format: "text" },
          ],
          rows: bundle.payments.map((pay) => ({
            ...pay,
            paymentDate: formatDate(pay.paymentDate),
          })),
        },
      ],
      summary: [
        { label: "Total Sales", value: formatMoney(f.totalSales) },
        { label: "Outstanding", value: formatMoney(f.outstanding) },
        { label: "Overdue", value: formatMoney(f.overdue) },
        { label: "Credit Utilization", value: `${f.creditUtilizationPercent}%` },
      ],
      notes: bundle.aiSummary.paragraphs.join("\n"),
      fileName: `Customer360_${p.customerCode}`,
    },
    type
  );
}

export { ExportType };
