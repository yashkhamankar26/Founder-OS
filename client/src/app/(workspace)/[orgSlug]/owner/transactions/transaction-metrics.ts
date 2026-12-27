import { calendarDate, monthIndex } from "@/lib/reporting-dates";
import { invoiceBalance } from "@/lib/workspace-finance";
import type { StoredInvoice } from "../invoices/invoice-store";
import type { StoredTransaction } from "./transaction-store";

export function getTransactionMetrics(
  transactions: readonly StoredTransaction[],
  invoices: readonly StoredInvoice[],
  today: string,
) {
  const currentMonth = monthIndex(today);
  const dayOfMonth = Number(today.slice(8, 10));
  const current = { inflow: 0, outflow: 0, completedCount: 0 };
  const previous = { inflow: 0, outflow: 0 };
  const daily = Array.from({ length: dayOfMonth }, () => ({ inflow: 0, outflow: 0 }));
  const currentTransactionIds = new Set<StoredTransaction["id"]>();
  const pending = { amount: 0, count: 0, amounts: [] as number[] };

  for (const transaction of transactions) {
    const amount = Math.round(Math.abs(transaction.amount) * 100);
    if (transaction.status === "Pending") {
      pending.amount += amount;
      pending.count++;
      pending.amounts.push(amount);
    }

    const date = calendarDate(transaction.date);
    if (!date || date > today) continue;
    const month = monthIndex(date);
    const day = Number(date.slice(8, 10));
    if (month === currentMonth) currentTransactionIds.add(transaction.id);
    if (transaction.status !== "Completed") continue;

    const direction = transaction.kind === "Income" ? "inflow" : "outflow";
    if (month === currentMonth) {
      current[direction] += amount;
      current.completedCount++;
      daily[day - 1][direction] += amount;
    } else if (month === currentMonth - 1 && day <= dayOfMonth) {
      previous[direction] += amount;
    }
  }

  const overdue = { count: 0, balance: 0 };
  for (const invoice of invoices) {
    const balance = Math.round(invoiceBalance(invoice) * 100);
    const due = calendarDate(invoice.dueDate);
    if (balance <= 0 || (due ? due >= today : invoice.status !== "Overdue")) continue;
    overdue.count++;
    overdue.balance += balance;
  }

  return { current, previous, daily, currentTransactionIds, pending, overdue };
}
