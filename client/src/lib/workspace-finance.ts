"use client";

import { useSyncExternalStore } from "react";
import { readInvoices } from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";
import { readExpenses } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { readTransactions, type StoredTransaction } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import { calendarDate, dayMilliseconds, reportingDate } from "./reporting-dates";
import { readResource, subscribe } from "./workspace-state";

export type CashAccount = { id: string; name: string; balance: number; kind: "Bank" | "Petty Cash" | "Wallet" | "Fixed Deposit"; status: string; lastFour?: string; institution?: string; openingBalanceDate?: string };
export type CashMovement = { id: string; date: string; description: string; amount: number; kind: string; status: string; accountId?: string; fromId?: string; toId?: string };
export type CashData = { accounts: CashAccount[]; movements: CashMovement[] };
const noCash: CashData = { accounts: [], movements: [] };
export const cashData = () => readResource("accounts", noCash);
const empty: never[] = [];
const emptyRows = () => empty;
const emptyCash = () => noCash;

export function useWorkspaceFinance() {
  const cash = useSyncExternalStore(subscribe, cashData, emptyCash);
  const expenses = useSyncExternalStore(subscribe, readExpenses, emptyRows);
  const invoices = useSyncExternalStore(subscribe, readInvoices, emptyRows);
  const transactions = useSyncExternalStore(subscribe, readTransactions, emptyRows);
  return { cash, expenses, invoices, transactions };
}

export const currentDate = reportingDate;
export const currency = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);

export function cashPeriodBounds(days: number, now = new Date()) {
  const end = Date.parse(calendarDate(now.toISOString())!) + dayMilliseconds;
  return { start: end - dayMilliseconds * days, end };
}

export function financePeriodDays(range: string) {
  return range === "Last 365 Days" ? 365 : range === "Last 90 Days" ? 90 : 30;
}

export function inFinancePeriod(date: string, days: number, now = new Date()) {
  const { start, end } = cashPeriodBounds(days, now);
  const timestamp = Date.parse(calendarDate(date) ?? "");
  return timestamp >= start && timestamp < end;
}

export function financePeriodSummary(data: Pick<ReturnType<typeof useWorkspaceFinance>, "transactions" | "invoices" | "expenses">, range: string, now = new Date()) {
  const days = financePeriodDays(range);
  const transactions = data.transactions.filter((row) => row.status === "Completed" && inFinancePeriod(row.date, days, now));
  const series = cashSeries(transactions, days, 6, now);
  const inflowPaise = series.reduce((sum, row) => sum + Math.round(row.income * 100), 0);
  const outflowPaise = series.reduce((sum, row) => sum + Math.round(row.expenses * 100), 0);
  return {
    transactions,
    series,
    income: inflowPaise / 100,
    outgoing: outflowPaise / 100,
    netMovement: (inflowPaise - outflowPaise) / 100,
    invoiced: data.invoices.reduce((sum, row) =>
      sum + (row.status !== "Draft" && inFinancePeriod(row.issueDate, days, now) ? Math.round(row.amount * 100) : 0), 0) / 100,
    receivables: data.invoices.reduce((sum, row) => sum + Math.round(invoiceBalance(row) * 100), 0) / 100,
    payables: data.expenses.reduce((sum, row) => sum + expenseOutstandingPaise(row, data.transactions), 0) / 100,
  };
}

export function expenseOutstandingPaise(expense: ReturnType<typeof useWorkspaceFinance>["expenses"][number], transactions: StoredTransaction[]) {
  if (expense.status !== "Approved" || !expense.reimbursable) return 0;
  const linkedPaise = transactions.reduce((sum, row) =>
    sum + (row.status === "Completed" && row.kind === "Expense" && !row.paymentCorrection && String(row.linkedRecord) === String(expense.id)
      ? Math.round(Math.abs(row.amount) * 100) : 0), 0);
  return Math.max(0, Math.round(expense.amount * 100) - Math.max(linkedPaise, Math.round((expense.reimbursement?.amount ?? 0) * 100)));
}

export function cashSeries(transactions: StoredTransaction[], days: number, count = 6, now = new Date()) {
  const { start, end } = cashPeriodBounds(days, now);
  const length = (end - start) / count;
  const buckets = Array.from({ length: count }, (_, index) => ({
    label: new Date(start + length * index).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
    income: 0,
    expenses: 0,
    transactionCount: 0,
  }));
  for (const row of transactions) {
    if (row.status !== "Completed") continue;
    const timestamp = Date.parse(calendarDate(row.date) ?? "");
    const bucket = buckets[Math.floor((timestamp - start) / length)];
    if (!bucket) continue;
    bucket[row.kind === "Income" ? "income" : "expenses"] += Math.round(Math.abs(row.amount) * 100);
    bucket.transactionCount++;
  }
  return buckets.map((row) => ({ ...row, income: row.income / 100, expenses: row.expenses / 100 }));
}

export function invoiceBalance(invoice: { amount: number; paidAmount?: number; status: string }) {
  if (invoice.status === "Draft") return 0;
  const paid = invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0);
  return Math.max(0, Math.round(invoice.amount * 100) - Math.round(paid * 100)) / 100;
}
