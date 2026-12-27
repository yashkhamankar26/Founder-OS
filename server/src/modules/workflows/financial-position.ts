import { minor } from "../../common/utils/money.ts";
import { todayInWorkspace, workspaceTimestamp } from "../../common/utils/workspace-date.ts";
import type { Organization } from "../organizations/organization.model.ts";
import type { ResourceState, ResourceValue } from "../organizations/organization.validation.ts";
import type { Scenario } from "./workflow.validation.ts";

type Invoice = ResourceValue<"invoices">[number];
type Transaction = ResourceValue<"transactions">[number];
type Expense = ResourceValue<"expenses">[number];
const emptyEntries: Transaction[] = [];
const entriesByInvoice = new WeakMap<Transaction[], Map<string, Transaction[]>>();
export const DAY = 86400000;
export const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
export function recordDay(value: unknown) {
  const stamp = workspaceTimestamp(value);
  return stamp ? todayInWorkspace(new Date(stamp)) : null;
}
export const paidMinor = (invoice: Invoice) => minor(invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0));

export function expensePaidMinor(expense: Expense, transactions: Transaction[]) {
  const recorded = transactions.reduce((sum, row) => sum + (
    row.status === "Completed" && row.kind === "Expense" && !row.paymentCorrection && String(row.linkedRecord) === String(expense.id)
      ? minor(Math.abs(row.amount)) : 0
  ), 0);
  return Math.max(recorded, minor(expense.reimbursement?.amount ?? 0));
}

export function settledExpensePayment(expense: Expense, transactions: Transaction[]) {
  if (expense.reimbursement) return expense.reimbursement;
  if (!expense.reimbursable || expense.status !== "Approved" || expense.amount <= 0 ||
    expensePaidMinor(expense, transactions) < minor(expense.amount)) return undefined;
  const dates = transactions.flatMap((row) => {
    if (row.status !== "Completed" || row.kind !== "Expense" || row.paymentCorrection ||
      String(row.linkedRecord) !== String(expense.id)) return [];
    const date = recordDay(row.date);
    return date ? [date] : [];
  }).sort();
  const date = dates.at(-1);
  return date ? { amount: expense.amount, paidAt: date + "T00:00:00.000Z" } : undefined;
}

export function invoicePayments(state: ResourceState, invoiceId: string) {
  const transactions = state.transactions?.value;
  if (!transactions) return emptyEntries;
  let grouped = entriesByInvoice.get(transactions);
  if (!grouped) {
    grouped = new Map();
    for (const tx of transactions) {
      if (tx.linkedRecord == null || tx.status !== "Completed" || (tx.kind !== "Income" && tx.paymentCorrection !== true)) continue;
      const id = String(tx.linkedRecord);
      const payments = grouped.get(id);
      if (payments) payments.push(tx);
      else grouped.set(id, [tx]);
    }
    entriesByInvoice.set(transactions, grouped);
  }
  return grouped.get(invoiceId) ?? emptyEntries;
}

export function invoicePosition(state: ResourceState, invoice: Invoice, cutoff: string, today = todayInWorkspace()) {
  const issued = recordDay(invoice.issueDate);
  if (invoice.status === "Draft" || (issued && issued > cutoff)) return null;
  const entries = invoicePayments(state, String(invoice.id)).filter((tx) => recordDay(tx.date));
  const signed = (tx: typeof entries[number]) => (tx.kind === "Income" ? 1 : -1) * minor(Number(tx.allocatedAmount ?? Math.abs(tx.amount)));
  const historical = Math.max(0, paidMinor(invoice) - entries.reduce((total, tx) => total + signed(tx), 0));
  const legacyDate = recordDay(invoice.historicalPaidDate ?? state.invoiceDetails?.value[invoice.id]?.paidDate);
  const unverified = historical > 0 && !legacyDate;
  const paid = entries.reduce((total, tx) => recordDay(tx.date)! <= cutoff ? total + signed(tx) : total, 0)
    + ((legacyDate && legacyDate <= cutoff) || (unverified && cutoff >= today) ? historical : 0);
  const outstanding = Math.max(0, minor(invoice.amount) - paid);
  const due = recordDay(invoice.dueDate);
  return { outstanding: outstanding / 100, paid: paid / 100, due, issued, unverified, historicalPayment: historical ? { amount: historical / 100, date: legacyDate } : null,
    daysOverdue: due && outstanding > 0 ? Math.max(0, Math.round((Date.parse(cutoff) - Date.parse(due)) / DAY)) : 0 };
}

export function cashFlow(state: ResourceState, from: string, to: string) {
  let inflow = 0;
  let outflow = 0;
  let count = 0;
  for (const tx of state.transactions?.value ?? []) {
    const day = recordDay(tx.date);
    if (tx.status !== "Completed" || !day || day < from || day > to || (tx.kind !== "Income" && tx.kind !== "Expense")) continue;
    count++;
    const amount = minor(Math.abs(tx.amount));
    if (tx.kind === "Income") inflow += amount;
    else outflow += amount;
  }
  return { inflow: inflow / 100, outflow: outflow / 100, net: (inflow - outflow) / 100, count };
}

type Line = { id: string; date: string; label: string; amount: number; source: "invoice" | "expense" | "transaction" | "obligation" | "scenario" };
export function recurringDate(start: string, day: string, cadence: "Once" | "Weekly" | "Monthly") {
  if (day < start) return false;
  if (cadence === "Once") return day === start;
  if (cadence === "Weekly") return (Date.parse(day) - Date.parse(start)) % (7 * DAY) === 0;
  const end = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).getUTCDate();
  return Number(day.slice(-2)) === Math.min(end, Number(start.slice(-2)));
}

export function forecast(workspace: Organization, today: string, scenario?: Scenario) {
  const to = shift(today, 29);
  const state = workspace.state;
  const accounts = (state.accounts?.value.accounts ?? []).filter((account) => account.status !== "Locked");
  const missing = accounts.filter(({ openingBalanceDate }) => typeof openingBalanceDate !== "string" || openingBalanceDate > today);
  const available = !accounts.length || missing.length ? null : accounts.reduce((total, { balance }) => total + minor(balance), 0);
  const lines: Line[] = [];
  const undated: Omit<Line, "date">[] = [];
  function add(id: string, date: string | null, label: string, amount: number, source: Line["source"]) {
    if (!date) { undated.push({ id, label, amount: amount / 100, source }); return; }
    const expected = date < today ? today : date;
    if (expected <= to) lines.push({ id, date: expected, label, amount, source });
  }
  const txs = state.transactions?.value ?? [];
  const scheduledExpenses = new Set(txs.filter((tx) => tx.status === "Pending" && tx.kind === "Expense" && tx.linkedRecord != null).map((tx) => String(tx.linkedRecord)));
  const expenses = state.expenses?.value ?? [];
  const pendingAllocations = new Map<string, number>();
  for (const invoice of state.invoices?.value ?? []) {
    const position = invoicePosition(state, invoice, today, today);
    if (!position?.outstanding) continue;
    const id = String(invoice.id);
    const promise = workspace.workflow?.followUps.find((row) => row.invoiceId === id)?.promise;
    const override = scenario?.receipts.find(({ invoiceId }) => invoiceId === id)?.date;
    add(id, override ?? promise ?? position.due, invoice.client, minor(position.outstanding), "invoice");
  }
  for (const tx of txs) {
    if (tx.status !== "Pending" || tx.kind !== "Expense") continue;
    const linked = expenses.find(({ id }) => String(id) === String(tx.linkedRecord));
    const amount = minor(Math.abs(tx.amount));
    const key = String(tx.linkedRecord);
    const allocated = pendingAllocations.get(key) ?? 0;
    const expected = linked ? Math.min(amount, minor(linked.amount) - expensePaidMinor(linked, txs) - allocated) : amount;
    if (linked && expected > 0) pendingAllocations.set(key, allocated + expected);
    if (expected > 0) add(String(tx.id), recordDay(tx.date), tx.description, -expected, "transaction");
  }
  for (const expense of expenses) {
    const id = String(expense.id);
    if (expense.status !== "Approved" || scheduledExpenses.has(id)) continue;
    if (workspace.workflow?.obligations.some((row) => row.expenseId === id)) continue;
    const outstanding = minor(expense.amount) - expensePaidMinor(expense, txs);
    if (outstanding > 0 && (expense.reimbursable || expense.dueDate)) add(id, recordDay(expense.dueDate), expense.description, -outstanding, "expense");
  }
  for (const item of workspace.workflow?.obligations ?? []) {
    const linked = expenses.find(({ id }) => String(id) === item.expenseId);
    if (item.expenseId && (!linked || linked.status !== "Approved" || scheduledExpenses.has(item.expenseId))) continue;
    const amount = linked ? Math.min(minor(item.amount), minor(linked.amount) - expensePaidMinor(linked, txs)) : minor(item.amount);
    if (amount <= 0) continue;
    if (item.cadence === "Once" && !item.paid?.length) add(item.id, item.date, item.label, -amount, "obligation");
    else for (let day = today; day <= to; day = shift(day, 1)) {
      if (recurringDate(item.date, day, item.cadence) && !item.paid?.some(({ date }) => date === day)) add(item.id, day, item.label, -amount, "obligation");
    }
  }
  for (const [index, item] of (scenario?.spending ?? []).entries()) add(String(index), item.date, item.label, -minor(item.amount), "scenario");
  lines.sort((a, b) => a.date.localeCompare(b.date));
  let balance = available;
  let low = null as number | null;
  const days = Array.from({ length: 30 }, (_, index) => {
    const date = shift(today, index);
    const daily = lines.filter((line) => line.date === date);
    const delta = daily.reduce((total, row) => total + row.amount, 0);
    if (balance !== null) {
      balance += delta;
      low = low === null ? balance : Math.min(low, balance);
    }
    return { date, delta: delta / 100, closing: balance === null ? null : balance / 100 };
  });
  return {
    from: today, to, available: available === null ? null : available / 100, closing: days.at(-1)!.closing,
    lowest: low === null ? null : Number(low) / 100, accounts: accounts.map(({ id, name, balance, openingBalanceDate, balanceUpdatedAt }) => ({ id, name, balance, openingBalanceDate, balanceUpdatedAt })),
    missing: missing.map(({ name }) => name), undated, days, lines: lines.map((row) => ({ ...row, amount: row.amount / 100 })),
    upcoming: -lines.filter(({ amount }) => amount < 0).reduce((total, { amount }) => total + amount, 0) / 100,
  };
}
