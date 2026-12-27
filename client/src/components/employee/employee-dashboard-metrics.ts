import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { calendarDate, dayMilliseconds } from "@/lib/reporting-dates";

export type ExpensePeriod =
  | "This Week"
  | "This Month"
  | "Last 30 Days"
  | "Custom Range";
export type ExpenseDateRange = { from: string; to: string };

export function expenseDateRange(
  period: ExpensePeriod,
  today: string,
  custom: ExpenseDateRange,
): ExpenseDateRange {
  if (period === "Custom Range") return custom;
  const now = new Date(today + "T00:00:00Z");
  const offset = period === "This Week" ? (now.getUTCDay() + 6) % 7 : 29;
  const from =
    period === "This Month"
      ? today.slice(0, 7) + "-01"
      : new Date(+now - offset * dayMilliseconds).toISOString().slice(0, 10);
  return { from, to: today };
}

export function expensesInRange(
  expenses: readonly StoredExpense[],
  { from, to }: ExpenseDateRange,
) {
  return expenses.filter((expense) => {
    const date = calendarDate(expense.date);
    return date !== undefined && date >= from && date <= to;
  });
}

export function summarizeEmployeeExpenses(expenses: readonly StoredExpense[]) {
  let submitted = 0,
    approved = 0,
    pending = 0,
    rejected = 0;
  let approvedForPayment = 0,
    reimbursed = 0;
  for (const expense of expenses) {
    const amount = Math.round(expense.amount * 100);
    submitted += amount;
    if (expense.status === "Pending") pending += amount;
    if (expense.status === "Rejected") rejected += amount;
    if (expense.status === "Approved") {
      approved += amount;
      if (expense.reimbursable) {
        approvedForPayment += amount;
        reimbursed += Math.min(
          amount,
          Math.round((expense.reimbursement?.amount ?? 0) * 100),
        );
      }
    }
  }
  return {
    submitted: submitted / 100,
    approved: approved / 100,
    pending: pending / 100,
    rejected: rejected / 100,
    approvedForPayment: approvedForPayment / 100,
    reimbursed: reimbursed / 100,
    remaining: (approvedForPayment - reimbursed) / 100,
  };
}

export function employeeExpenseStatus(expense: StoredExpense) {
  return expense.reimbursement ? "Reimbursed" : expense.status;
}

export function employeeExpenseMatches(expense: StoredExpense, query: string) {
  return `${expense.description} ${expense.category} ${expense.vendor ?? ""} ${expense.id}`
    .toLowerCase()
    .includes(query.trim().toLowerCase());
}

export function latestExpenseDecision(expense: StoredExpense) {
  return Array.isArray(expense.approvalTrail)
    ? expense.approvalTrail.find((entry) => {
        const event =
          typeof entry?.event === "string" ? entry.event.toLowerCase() : "";
        return (
          event.startsWith(expense.status.toLowerCase()) ||
          (expense.status === "Rejected" && event === "returned for revision")
        );
      })
    : undefined;
}

export function employeeExpenseActivity(expenses: readonly StoredExpense[]) {
  return expenses
    .flatMap((expense) => {
      const entries = [
        {
          key: `${expense.id}-submitted`,
          kind: "Pending" as const,
          at: expense.submittedAt ?? expense.date,
          expense,
        },
      ];
      const decisionAt =
        expense.reviewedAt ?? latestExpenseDecision(expense)?.at;
      return [
        ...entries,
        ...(expense.status !== "Pending" && decisionAt
          ? [
              {
                key: `${expense.id}-decision`,
                kind: expense.status,
                at: decisionAt,
                expense,
              },
            ]
          : []),
        ...(expense.reimbursement
          ? [
              {
                key: `${expense.id}-payment`,
                kind: "Reimbursed" as const,
                at: expense.reimbursement.paidAt,
                expense,
              },
            ]
          : []),
      ];
    })
    .filter(({ at }) => Number.isFinite(Date.parse(at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export const employeeMoney = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
}).format;

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});
export function employeeDate(value: string) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? dateLabel.format(timestamp) : "—";
}
