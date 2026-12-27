import { readResource, saveResource, subscribe } from "@/lib/workspace-state";

export type StoredTransaction = {
  id: string | number;
  date: string;
  description: string;
  category: string;
  method: string;
  status: "Completed" | "Pending" | "Failed";
  amount: number;
  kind: "Income" | "Expense";
  reference?: string;
  linkedRecord?: string;
  notes?: string;
  receiptName?: string;
  counterparty?: string;
  bankReference?: string;
  account?: string;
  accountId?: string;
  baseAmount?: number;
  gstAmount?: number;
  reconciliationStatus?: string;
  paymentCorrection?: boolean;
  verifiedBy?: string;
  postedByMemberId?: string | number;
  verifiedAt?: string;
  remarks?: string;
};

export const transactionStorageKey = "founder-os-owner-transactions";

const empty: StoredTransaction[] = [];
export function readTransactions(_fallback?: StoredTransaction[]) {
  return readResource(transactionStorageKey, empty);
}
export const subscribeToTransactions = subscribe;
export function saveTransactions(transactions: StoredTransaction[]) {
  return saveResource(transactionStorageKey, transactions);
}
