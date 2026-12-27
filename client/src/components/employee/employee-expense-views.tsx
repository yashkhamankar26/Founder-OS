"use client";

import { CheckCircleIcon, ReceiptIcon, WalletIcon, XCircleIcon } from "@phosphor-icons/react";
import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { employeeDate, employeeExpenseActivity, employeeExpenseStatus, employeeMoney } from "./employee-dashboard-metrics";
import { employeeLinkClass, employeeTone, toneIconClass } from "./employee-styles";

const tones = {
  Pending: "amber",
  Approved: "purple",
  Rejected: "red",
  Reimbursed: "mint",
} as const;
const emptyClass = "px-[5px]! py-[13px]! text-center text-[12px] text-[#bdc5c6]";

export function StatusBadge({ expense }: { expense: StoredExpense }) {
  const status = employeeExpenseStatus(expense);
  return (
    <span className={`inline-block rounded-[9px] border px-[5px] py-px text-[10px] leading-[1.2] text-(--accent) [background:color-mix(in_srgb,var(--chart)_19%,var(--tint))] [border-color:color-mix(in_srgb,var(--chart)_55%,transparent)] ${employeeTone[tones[status]]}`}>
      {status}
    </span>
  );
}


export function ExpenseTable({
  expenses,
  view,
}: {
  expenses: readonly StoredExpense[];
  view: (expense: StoredExpense) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-left text-[11px] max-[1201px]:min-w-[435px] [&_:is(th,td)]:border-b [&_:is(th,td)]:border-[#2e3537] [&_:is(th,td)]:p-1 [&_:is(th,td)]:whitespace-nowrap [&_td:first-child]:max-w-[170px] [&_td:first-child]:truncate [&_th]:pt-2 [&_th]:text-left [&_th]:font-[480] [&_th]:text-[#c4c9cb] [&_tr:last-child_td]:border-b-0">
        <thead>
          <tr>
            <th scope="col">Expense Name</th>
            <th scope="col">Category</th>
            <th scope="col">Date</th>
            <th scope="col">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((expense) => (
            <tr key={expense.id}>
              <td title={expense.description}>{expense.description}</td>
              <td title={expense.category}>{expense.category}</td>
              <td>{employeeDate(expense.date)}</td>
              <td>{employeeMoney(expense.amount)}</td>
              <td>
                <StatusBadge expense={expense} />
              </td>
              <td>
                <button
                  type="button"
                  className={employeeLinkClass}
                  onClick={() => view(expense)}
                  aria-label={`View ${expense.description}`}
                >
                  {expense.status === "Rejected"
                    ? "View Reason / Resubmit"
                    : "View Details"}
                </button>
              </td>
            </tr>
          ))}
          {!expenses.length && (
            <tr>
              <td colSpan={6} className={emptyClass}>
                No expenses match this view.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function ActivityList({
  rows,
  onView,
}: {
  rows: ReturnType<typeof employeeExpenseActivity>;
  onView: (expense: StoredExpense) => void;
}) {
  return rows.length ? (
    <ul className="py-[3px] [&_strong]:font-semibold">
      {rows.map(({ key, at, kind, expense }) => {
        const Icon = {
          Pending: ReceiptIcon,
          Approved: CheckCircleIcon,
          Rejected: XCircleIcon,
          Reimbursed: WalletIcon,
        }[kind];
        const amount = (
          <strong>
            {employeeMoney(
              kind === "Reimbursed"
                ? (expense.reimbursement?.amount ?? 0)
                : expense.amount,
            )}
          </strong>
        );
        return (
          <li key={key}>
            <button
              type="button"
              className={`grid min-h-[30px] w-full grid-cols-[25px_minmax(0,1fr)_auto] items-center gap-[7px] rounded-[5px] text-left text-[12px] hover:bg-[#222829] ${employeeTone[kind === "Approved" ? "mint" : tones[kind]]}`}
              onClick={() => onView(expense)}
            >
              <span className={`h-6 w-[25px] rounded-md ${toneIconClass}`}>
                <Icon aria-hidden size={15} />
              </span>
              <span>
                {kind === "Pending" ? (
                  <>You submitted an expense of {amount}.</>
                ) : kind === "Reimbursed" ? (
                  <>Your reimbursement of {amount} was marked as paid.</>
                ) : (
                  <>
                    Your expense of {amount} was{" "}
                    <strong>{kind.toLowerCase()}</strong>.
                  </>
                )}
              </span>
              <time dateTime={at} className="text-[10px] whitespace-nowrap max-[641px]:text-[9px]">— {employeeDate(at)}</time>
            </button>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className={emptyClass}>No expense updates yet.</p>
  );
}
