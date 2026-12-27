import { readResource, saveResource, subscribe } from "@/lib/workspace-state";

export type InvoiceStatus = "Paid" | "Overdue" | "Pending" | "Draft";

export type StoredInvoice = {
  id: string;
  client: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  paidAmount?: number;
  balance?: number;
  project?: string;
  aging?: string;
  status: InvoiceStatus;
  details?: {
    lines: { description: string; hsn: string; quantity: number; rate: number; gst: number }[];
    notes: string;
    taxType: string;
    paymentTerms: string;
    autoReminders: boolean;
    currency: string;
    currencyEnabled: boolean;
  };
};

export type StoredInvoiceSummary = {
  invoiced: number;
  paid: number;
  overdue: number;
  drafts: number;
  draftCount: number;
};

export const invoiceStorageKey = "founder-os-owner-invoices";
export const invoiceSummaryStorageKey = "founder-os-owner-invoice-summary";
export const initialInvoiceSummary: StoredInvoiceSummary = {
  invoiced: 1090000,
  paid: 850000,
  overdue: 240000,
  drafts: 120000,
  draftCount: 2,
};

const empty: StoredInvoice[] = [];
export function readInvoices(_fallback?: StoredInvoice[]) {
  return readResource(invoiceStorageKey, empty);
}

let previous: StoredInvoice[] | undefined;
let summary: StoredInvoiceSummary = { invoiced: 0, paid: 0, overdue: 0, drafts: 0, draftCount: 0 };
export function readInvoiceSummary(_fallback?: StoredInvoiceSummary) {
  const invoices = readInvoices();
  if (invoices === previous) return summary;
  previous = invoices;
  summary = { invoiced: 0, paid: 0, overdue: 0, drafts: 0, draftCount: 0 };
  for (const invoice of invoices) {
    if (invoice.status === "Draft") {
      summary.drafts += invoice.amount;
      summary.draftCount += 1;
    } else {
      const paid = invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0);
      summary.invoiced += invoice.amount;
      summary.paid += paid;
      if (invoice.status === "Overdue") summary.overdue += Math.max(0, invoice.amount - paid);
    }
  }
  return summary;
}

export const subscribeToInvoices = subscribe;
export function saveInvoices(invoices: StoredInvoice[]) {
  return saveResource(invoiceStorageKey, invoices);
}
