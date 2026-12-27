import { readResource, saveResource, subscribe } from "@/lib/workspace-state";

export type ExpenseStatus = "Approved" | "Pending" | "Rejected";

export type StoredExpense = {
  id: string;
  description: string;
  category: string;
  method: string;
  date: string;
  amount: number;
  status: ExpenseStatus;
  recurring: boolean;
  reimbursable: boolean;
  vendor?: string;
  notes?: string;
  submittedBy?: string;
  receiptName?: string;
  receiptDataUrl?: string;
  receiptId?: string;
  receiptSize?: number;
  project?: string;
  itemDescription?: string;
  gstRate?: number;
  gstInputCredit?: boolean;
  vendorGstin?: string;
  billNumber?: string;
  billingCycle?: string;
  paymentAccount?: string;
  lineItems?: { description: string; hsn: string; baseAmount: number; gstRate: number }[];
  approvalTrail?: { event: string; by: string; at: string }[];
  reviews?: { memberId: string | number; status: Exclude<ExpenseStatus, "Pending">; amount: number; at: string }[];
  submittedAt?: string;
  reviewedAt?: string;
  reimbursement?: { amount: number; paidAt: string };
  recordReimbursement?: boolean;
};

export const expenseStorageKey = "founder-os-owner-expenses";
export const initialExpenses: StoredExpense[] = [
  {
    id: "EXP-2084",
    description: "AWS Cloud Infrastructure",
    category: "Cloud & Hosting",
    method: "Corporate Card",
    date: "2024-01-15",
    amount: 85000,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "Amazon Web Services",
    vendorGstin: "27AAACA8123F1Z5",
    billNumber: "AWS-IN-904821",
    billingCycle: "Jan 01 – Jan 31, 2024",
    paymentAccount: "HDFC ••9104",
    receiptName: "aws_jan2024_tax_invoice.pdf",
    submittedBy: "Aarav Sharma • Founder",
    lineItems: [
      { description: "AWS EC2 & RDS Production Instances", hsn: "998315", baseAmount: 55000, gstRate: 18 },
      { description: "AWS S3 Storage & CloudFront CDN", hsn: "998315", baseAmount: 17034, gstRate: 18 },
    ],
    approvalTrail: [
      { event: "Approved by Workspace Owner (Founder)", by: "Workspace Owner", at: "2024-01-15T16:15:00" },
      { event: "Card payment settled via HDFC ••9104", by: "System", at: "2024-01-15T11:20:00" },
      { event: "Expense submitted", by: "Aarav Sharma", at: "2024-01-15T11:18:00" },
    ],
  },
  {
    id: "EXP-2083",
    description: "RazorpayX Payroll Run",
    category: "Payroll",
    method: "NEFT",
    date: "2024-01-14",
    amount: 367500,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "RazorpayX",
  },
  {
    id: "EXP-2082",
    description: "Google Workspace Business",
    category: "Software",
    method: "Corporate Card",
    date: "2024-01-14",
    amount: 18500,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "Google",
  },
  {
    id: "EXP-2081",
    description: "Figma Organization Plan",
    category: "Software",
    method: "Corporate Card",
    date: "2024-01-12",
    amount: 24000,
    status: "Pending",
    recurring: true,
    reimbursable: false,
    vendor: "Figma Organization Plan",
    itemDescription: "Annual design system & prototyping seats — 4 team members",
    billNumber: "FIG-2024-88412",
    gstRate: 18,
    gstInputCredit: true,
    receiptName: "figma_org_receipt_jan24.pdf",
    notes: "Paid via HDFC Corporate Card ••9104. Awaiting GST invoice upload from design team.",
    lineItems: [{ description: "Annual design system & prototyping seats — 4 team members", hsn: "998313", baseAmount: 20339, gstRate: 18 }],
    approvalTrail: [{ event: "Expense submitted", by: "Aarav Sharma", at: "2024-01-12T10:15:00" }],
  },
  {
    id: "EXP-2080",
    description: "Growth & SEO Agency Retainer",
    category: "Marketing",
    method: "NEFT",
    date: "2024-01-10",
    amount: 50000,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "Growth Partners",
  },
  {
    id: "EXP-2079",
    description: "WeWork Co-working Space Rent",
    category: "Operations",
    method: "Bank Transfer",
    date: "2024-01-08",
    amount: 65000,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "WeWork",
  },
  {
    id: "EXP-2078",
    description: "Founder Travel & Client Meet",
    category: "Travel",
    method: "UPI",
    date: "2024-01-05",
    amount: 14500,
    status: "Pending",
    recurring: false,
    reimbursable: true,
    vendor: "Air India",
  },
  {
    id: "EXP-2077",
    description: "Azure Cloud Services",
    category: "Cloud & Hosting",
    method: "Corporate Card",
    date: "2024-01-03",
    amount: 210000,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "Microsoft Azure",
  },
  {
    id: "EXP-2076",
    description: "Contractor Payments",
    category: "Operations",
    method: "NEFT",
    date: "2024-01-02",
    amount: 95000,
    status: "Approved",
    recurring: true,
    reimbursable: false,
    vendor: "Independent Contractors",
  },
  {
    id: "EXP-2075",
    description: "Annual Security Review",
    category: "Software",
    method: "Bank Transfer",
    date: "2023-12-28",
    amount: 82500,
    status: "Pending",
    recurring: false,
    reimbursable: true,
    vendor: "SecureOps",
  },
  {
    id: "EXP-2074",
    description: "Office Equipment",
    category: "Operations",
    method: "Corporate Card",
    date: "2023-12-22",
    amount: 8000,
    status: "Approved",
    recurring: false,
    reimbursable: false,
    vendor: "Office Depot",
  },
  {
    id: "EXP-2073",
    description: "Campaign Production",
    category: "Marketing",
    method: "NEFT",
    date: "2023-12-18",
    amount: 20000,
    status: "Pending",
    recurring: false,
    reimbursable: true,
    vendor: "Creative Studio",
  },
  {
    id: "EXP-2072",
    description: "Client Travel Reimbursement",
    category: "Travel",
    method: "UPI",
    date: "2023-12-16",
    amount: 10000,
    status: "Pending",
    recurring: false,
    reimbursable: true,
    vendor: "Team Reimbursement",
  },
];

const empty: StoredExpense[] = [];
export function readExpenses(_fallback?: StoredExpense[]) {
  return readResource(expenseStorageKey, empty);
}
export const subscribeToExpenses = subscribe;
export function saveExpenses(expenses: StoredExpense[]) {
  return saveResource(expenseStorageKey, expenses);
}
