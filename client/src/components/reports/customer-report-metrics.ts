import { customerJoinDate } from "@/app/(workspace)/[orgSlug]/owner/customers/customer-metrics";
import type { StoredCustomer } from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";
import type { StoredTransaction } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import { calendarDay, dayMilliseconds } from "@/lib/reporting-dates";
import { invoiceBalance } from "@/lib/workspace-finance";

export const reportRanges = ["Last 7 Days", "Last 30 Days", "Last 90 Days", "This Year"] as const;
export type ReportRange = typeof reportRanges[number];
export type InvoicePaymentDates = Record<string, { paidDate?: string }>;

const label = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const dayOf = (date: number) => label.format(date * dayMilliseconds);

export function getCustomerReport(
  customers: readonly StoredCustomer[], transactions: readonly StoredTransaction[],
  details: InvoicePaymentDates, range: ReportRange, today: string,
) {
  const end = Date.parse(today) / dayMilliseconds;
  const start = range === "This Year"
    ? Date.UTC(Number(today.slice(0, 4)), 0, 1) / dayMilliseconds
    : end - ({ "Last 7 Days": 7, "Last 30 Days": 30, "Last 90 Days": 90 }[range] - 1);
  const days = end - start + 1;
  const count = Math.min(range === "Last 7 Days" ? 7 : 6, days);
  const periods = Array.from({ length: count }, (_, index) => {
    const from = start + Math.floor(index * days / count);
    const to = start + Math.floor((index + 1) * days / count) - 1;
    return { from, to, label: dayOf(to), active: 0, revenue: 0, collected: 0, outstanding: 0, paymentDays: 0, paidInvoices: 0 };
  });
  const bucket = (day: number | undefined) => day === undefined ? undefined : periods.find(({ from, to }) => day >= from && day <= to);
  const aging = [
    { label: "Current", color: "#22d3a0", amount: 0 },
    { label: "1–30 Days Overdue", color: "#8755ed", amount: 0 },
    { label: "31–90 Days Overdue", color: "#f59e0b", amount: 0 },
    { label: "91+ Days Overdue", color: "#ef4760", amount: 0 },
    { label: "No Due Date", color: "#8b93a4", amount: 0 },
  ];
  const includedInvoices = new Set<string>();
  const payments = new Map<string, { day: number; amount: number }[]>();
  for (const transaction of transactions) {
    if (transaction.status !== "Completed" || transaction.kind !== "Income" || !transaction.linkedRecord || transaction.amount <= 0) continue;
    const day = calendarDay(transaction.date);
    if (day === undefined || day > end) continue;
    const list = payments.get(transaction.linkedRecord) ?? [];
    list.push({ day, amount: transaction.amount });
    payments.set(transaction.linkedRecord, list);
  }

  let active = 0;
  let newActive = 0;
  let billedInvoices = 0;
  let overdueInvoices = 0;
  const rows = customers.map((customer) => {
    const joined = calendarDay(customerJoinDate(customer));
    if (customer.status === "Active") {
      active += 1;
      if (bucket(joined)) newActive += 1;
      for (const period of periods) {
        if (joined === undefined || joined <= period.to) period.active += 1;
      }
    }

    let totalBilled = 0;
    let outstanding = 0;
    let customerOverdue = 0;
    for (const invoice of customer.invoiceHistory ?? []) {
      if (invoice.status === "Draft" || includedInvoices.has(invoice.id)) continue;
      includedInvoices.add(invoice.id);
      const balance = invoiceBalance(invoice);
      const issued = calendarDay(invoice.issueDate);
      const issuePeriod = bucket(issued);
      if (issuePeriod) {
        billedInvoices += 1;
        issuePeriod.revenue += invoice.amount;
        issuePeriod.outstanding += balance;
        totalBilled += invoice.amount;
        outstanding += balance;
        if (balance > 0) {
          const due = calendarDay(invoice.dueDate);
          const age = due === undefined ? undefined : end - due;
          const group = age === undefined ? 4 : age <= 0 ? 0 : age <= 30 ? 1 : age <= 90 ? 2 : 3;
          aging[group].amount += balance;
          if (age === undefined ? invoice.status === "Overdue" : age > 0) {
            overdueInvoices += 1;
            customerOverdue += 1;
          }
        }
      }

      const receipts = payments.get(invoice.id);
      const paidDate = calendarDay(details[invoice.id]?.paidDate);
      let lastReceipt = paidDate;
      let ledgerTotal = 0;
      for (const receipt of receipts ?? []) {
        const period = bucket(receipt.day);
        if (period) period.collected += receipt.amount;
        lastReceipt = Math.max(lastReceipt ?? receipt.day, receipt.day);
        ledgerTotal += receipt.amount;
      }
      if (!receipts?.length) {
        const period = bucket(paidDate);
        if (period) period.collected += Math.max(0, invoice.amount - balance);
      }
      if (invoice.amount > 0 && balance === 0 && issued !== undefined && lastReceipt !== undefined && lastReceipt >= issued &&
          (paidDate !== undefined || Math.round(ledgerTotal * 100) >= Math.round(invoice.amount * 100))) {
        const period = bucket(lastReceipt);
        if (period) {
          period.paymentDays += lastReceipt - issued;
          period.paidInvoices += 1;
        }
      }
    }

    return { ...customer, totalBilled, outstanding, overdueInvoices: customerOverdue };
  });

  const revenue = periods.reduce((total, period) => total + period.revenue, 0);
  const outstanding = periods.reduce((total, period) => total + period.outstanding, 0);
  const paidInvoices = periods.reduce((total, period) => total + period.paidInvoices, 0);
  const paymentDays = periods.reduce((total, period) => total + period.paymentDays, 0);

  return {
    rows, periods, active, newActive, revenue, billedInvoices, outstanding, overdueInvoices, paidInvoices,
    averagePaymentDays: paidInvoices ? paymentDays / paidInvoices : null,
    aging: aging.filter((group, index) => index < 4 || group.amount > 0),
  };
}
