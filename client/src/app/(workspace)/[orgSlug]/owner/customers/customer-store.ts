import { readResource, saveResource, subscribe } from "@/lib/workspace-state";
import { readInvoices, type StoredInvoice } from "../invoices/invoice-store";

export type CustomerStatus = "Active" | "Overdue" | "Pending" | "Inactive";

export type StoredCustomer = {
  id: string;
  company: string;
  contact: string;
  email: string;
  city: string;
  totalBilled: number;
  outstanding: number;
  paidInvoices: number;
  overdueInvoices: number;
  status: CustomerStatus;
  notes?: string;
  role?: string;
  phone?: string;
  gstin?: string;
  billingAddress?: string;
  paymentTerms?: string;
  clientSince?: string;
  createdAt?: string;
  averagePaymentDays?: number;
  invoiceHistory?: { id: string; issueDate: string; dueDate: string; amount: number; paidAmount?: number; status: string }[];
  activity?: { text: string; date: string }[];
  legalName?: string;
  industry?: string;
  panNumber?: string;
  billingCity?: string;
  pinCode?: string;
  currency?: string;
  autoPaymentReminders?: boolean;
};

export type CustomerSummary = {
  totalCustomers: number;
  activeClients: number;
  overdueAccounts: number;
  overdueAmount: number;
  portfolioRevenue: number;
};

export const customerStorageKey = "founder-os-owner-customers";
export const customerSummaryStorageKey = "founder-os-owner-customer-summary";

export const initialCustomers: StoredCustomer[] = [
  { id: "CUS-1024", company: "TechNova Solutions", contact: "Aarav Sharma", role: "VP Engineering", email: "aarav@technova.in", phone: "+91 98201 44510", city: "Mumbai, India", gstin: "27AAACT4512B1Z9", billingAddress: "Level 8, One BKC, Bandra East, Mumbai 400051", paymentTerms: "Net 30 Days • NEFT", clientSince: "Jan 2023", averagePaymentDays: 11, totalBilled: 250000, outstanding: 0, paidInvoices: 6, overdueInvoices: 0, status: "Active", notes: "Long-term SaaS customer.", invoiceHistory: [{ id: "INV-1042", issueDate: "Jan 15, 2024", dueDate: "Feb 15, 2024", amount: 250000, status: "Paid" }, { id: "INV-1035", issueDate: "Dec 10, 2023", dueDate: "Jan 10, 2024", amount: 85000, status: "Paid" }, { id: "INV-1028", issueDate: "Nov 05, 2023", dueDate: "Dec 05, 2023", amount: 65000, status: "Paid" }, { id: "INV-1019", issueDate: "Oct 01, 2023", dueDate: "Oct 31, 2023", amount: 50000, status: "Paid" }], activity: [{ text: "Invoice #INV-1042 paid in full (₹2,50,000)", date: "Feb 10, 2024" }, { text: "Monthly QBR call completed", date: "Jan 22, 2024" }, { text: "Invoice #INV-1042 sent to aarav@technova.in", date: "Jan 15, 2024" }] },
  { id: "CUS-1023", company: "Digital Growth Co.", contact: "Priya Nair", email: "priya@digitalgrowth.co", city: "Bengaluru, India", totalBilled: 180000, outstanding: 180000, paidInvoices: 0, overdueInvoices: 2, status: "Overdue", notes: "Follow up on two overdue invoices." },
  { id: "CUS-1022", company: "Creative Minds Pvt. Ltd.", contact: "Rohan Verma", email: "rohan@creativeminds.in", city: "Delhi NCR, India", totalBilled: 120000, outstanding: 0, paidInvoices: 4, overdueInvoices: 0, status: "Active" },
  { id: "CUS-1021", company: "Apex Retail India", contact: "Sneha Kulkarni", email: "sneha@apexretail.in", city: "Pune, India", totalBilled: 90000, outstanding: 60000, paidInvoices: 0, overdueInvoices: 1, status: "Pending", notes: "Payment promised this week." },
  { id: "CUS-1020", company: "NexGen Cloud Labs", contact: "Vikram Desai", email: "vikram@nexgencloud.io", city: "Hyderabad, India", totalBilled: 85000, outstanding: 0, paidInvoices: 3, overdueInvoices: 0, status: "Active" },
  { id: "CUS-1019", company: "Verve Studio", contact: "Ananya Iyer", email: "ananya@vervestudio.in", city: "Chennai, India", totalBilled: 65000, outstanding: 0, paidInvoices: 2, overdueInvoices: 0, status: "Inactive" },
];

export const initialCustomerSummary: CustomerSummary = {
  totalCustomers: 24,
  activeClients: 18,
  overdueAccounts: 3,
  overdueAmount: 240000,
  portfolioRevenue: 862069,
};

const empty: StoredCustomer[] = [];
let previousCustomers: StoredCustomer[] | undefined;
let previousInvoices: StoredInvoice[] | undefined;
let customersWithInvoices: StoredCustomer[] = empty;

export function readCustomers(_fallback?: StoredCustomer[]) {
  const customers = readResource(customerStorageKey, empty);
  const invoices = readInvoices();
  if (customers === previousCustomers && invoices === previousInvoices) return customersWithInvoices;
  previousCustomers = customers;
  previousInvoices = invoices;
  const byClient = Map.groupBy(invoices.filter((row) => row.status !== "Draft"), (row) => row.client.trim().toLowerCase());
  customersWithInvoices = customers.map((customer) => {
    const related = byClient.get(customer.company.trim().toLowerCase()) || [];
    const paid = (invoice: StoredInvoice) => invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0);
    const outstanding = related.reduce((sum, row) => sum + Math.max(0, row.amount - paid(row)), 0);
    const overdueInvoices = related.filter((row) => row.status === "Overdue").length;
    return {
      ...customer, outstanding, overdueInvoices, totalBilled: related.reduce((sum, row) => sum + row.amount, 0),
      paidInvoices: related.filter((row) => row.status === "Paid").length,
      invoiceHistory: related.map(({ id, issueDate, dueDate, amount, paidAmount, status }) => ({ id, issueDate, dueDate, amount, paidAmount, status })),
    };
  });
  return customersWithInvoices;
}

let summarized: StoredCustomer[] | undefined;
let summary: CustomerSummary = { totalCustomers: 0, activeClients: 0, overdueAccounts: 0, overdueAmount: 0, portfolioRevenue: 0 };
export function readCustomerSummary(_fallback?: CustomerSummary) {
  const customers = readCustomers();
  if (customers === summarized) return summary;
  summarized = customers;
  summary = {
    totalCustomers: customers.length,
    activeClients: customers.filter((row) => row.status === "Active").length,
    overdueAccounts: customers.filter((row) => row.overdueInvoices > 0).length,
    overdueAmount: customers.reduce((total, row) => total + (row.overdueInvoices ? row.outstanding : 0), 0),
    portfolioRevenue: customers.reduce((total, row) => total + row.totalBilled, 0),
  };
  return summary;
}

export const subscribeToCustomers = subscribe;
export function saveCustomers(customers: StoredCustomer[]) {
  return saveResource(customerStorageKey, customers);
}
