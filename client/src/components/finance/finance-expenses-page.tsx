"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { currency, expenseOutstandingPaise, financePeriodDays, inFinancePeriod, useWorkspaceFinance } from "@/lib/workspace-finance";
import {
  readExpenses,
  saveExpenses,
  subscribeToExpenses,
  type ExpenseStatus,
  type StoredExpense,
} from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";

type Tab = "All Expenses" | "Pending Approval" | "Approved" | "Rejected";
const tabs: Tab[] = [
  "All Expenses",
  "Pending Approval",
  "Approved",
  "Rejected",
];
const panel =
  "rounded-[10px] border border-white/[.11] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const money = currency;
const statusClasses: Record<ExpenseStatus, string> = {
  Pending: "bg-amber-500/15 text-amber-300",
  Approved: "bg-emerald-500/15 text-emerald-300",
  Rejected: "bg-red-500/15 text-red-300",
};

function paymentStatus(expense: StoredExpense, transactions: ReturnType<typeof useWorkspaceFinance>["transactions"]) {
  if (expense.reimbursement) return "Paid";
  if (expense.status === "Approved" && expense.reimbursable && expense.amount > 0) {
    const outstanding = expenseOutstandingPaise(expense, transactions);
    if (!outstanding) return "Paid";
    if (outstanding < Math.round(expense.amount * 100)) return "Partially Paid";
  }
  return expense.reimbursable ? "Unpaid" : "Not applicable";
}

const noExpenses: StoredExpense[] = [];

function Icon({
  name,
  className = "h-4 w-4",
}: {
  name: "search" | "download" | "plus" | "eye" | "file" | "close";
  className?: string;
}) {
  const paths = {
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="7.2" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    eye: (
      <>
        <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" />
        <circle cx="12" cy="12" r="2.4" />
      </>
    ),
    file: (
      <>
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M14 3v5h5M9 13h6M9 17h6" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function FinanceExpensesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const expenseBase = `/${encodeURIComponent(orgSlug)}/finance/expenses`;
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    () => readExpenses(noExpenses),
    () => noExpenses,
  );
  const initialTab = useSearchParams().get("tab");
  const { transactions } = useWorkspaceFinance();
  const [range, setRange] = useState(initialTab ? "All Time" : "Last 30 Days");
  const periodExpenses = useMemo(() => expenses.filter((row) => range === "All Time" || inFinancePeriod(row.date, financePeriodDays(range))), [expenses, range]);
  const [tab, setTab] = useState<Tab>(initialTab === "pending" ? "Pending Approval" : initialTab === "approved" || initialTab === "unpaid" ? "Approved" : "All Expenses");
  const [onlyUnpaid, setOnlyUnpaid] = useState(initialTab === "unpaid");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [employee, setEmployee] = useState("All Employees");
  const [page, setPage] = useState(0);
  const [receipt, setReceipt] = useState<StoredExpense | null>(null);
  const [reason, setReason] = useState<StoredExpense | null>(null);
  const [notice, setNotice] = useState("");

const counts = useMemo(
    () => ({
      "All Expenses": periodExpenses.length,
      "Pending Approval": periodExpenses.filter((item) => item.status === "Pending")
        .length,
      Approved: periodExpenses.filter((item) => item.status === "Approved").length,
      Rejected: periodExpenses.filter((item) => item.status === "Rejected").length,
    }),
    [periodExpenses],
  );
  const filtered = useMemo(
    () =>
      periodExpenses.filter((item) => {
        const matchesTab =
          tab === "All Expenses" ||
          item.status === (tab === "Pending Approval" ? "Pending" : tab);
        const query = search.trim().toLowerCase();
        return (
          matchesTab &&
          (!onlyUnpaid || expenseOutstandingPaise(item, transactions) > 0) &&
          (!query ||
            `${item.id} ${item.description} ${item.category} ${item.submittedBy} ${item.vendor}`
              .toLowerCase()
              .includes(query)) &&
          (category === "All Categories" || item.category === category) &&
          (employee === "All Employees" || item.submittedBy === employee)
        );
      }),
    [periodExpenses, tab, search, category, employee, onlyUnpaid, transactions],
  );
  const categories = useMemo(
    () => [...new Set(expenses.map((item) => item.category))].sort(),
    [expenses],
  );
  const employees = useMemo(
    () =>
      [
        ...new Set(
          expenses.map((item) => item.submittedBy || "Workspace Owner"),
        ),
      ].sort(),
    [expenses],
  );
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const pendingAmount = periodExpenses
    .filter((item) => item.status === "Pending")
    .reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
  const totalAmount = periodExpenses.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
  const approvedAmount = periodExpenses
    .filter((item) => item.status === "Approved")
    .reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100;
  const dateLabel = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  async function updateStatus(expense: StoredExpense, status: ExpenseStatus) {
    if (!(await saveExpenses(
      expenses.map((item) =>
        item.id === expense.id
          ? {
              ...item,
              status,
              approvalTrail: [
                {
                  event: `${status} by Finance Manager`,
                  by: "Finance Manager",
                  at: new Date().toISOString(),
                },
                ...(item.approvalTrail || []),
              ],
            }
          : item,
      ),
    ))) return;
    setNotice(`${expense.id} ${status.toLowerCase()}.`);
    window.setTimeout(() => setNotice(""), 2800);
  }

  function exportCsv() {
    const rows = [
      [
        "Expense ID",
        "Description",
        "Category",
        "Submitted By",
        "Date",
        "Amount",
        "Approval status",
        "Payment status",
      ],
      ...filtered.map((item) => [
        item.id,
        item.description,
        item.category,
        item.submittedBy || "",
        item.date,
        String(item.amount),
        item.status,
        paymentStatus(item, transactions),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `expenses-${orgSlug}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1 text-[12px] text-white/55">
            Finance Dashboard <span className="mx-1">/</span>{" "}
            <span className="text-white/80">Expenses &amp; Approvals</span>
          </div>
          <h1 className="text-[23px] font-bold tracking-tight sm:text-[26px]">
            Expenses &amp; Approvals
          </h1>
          <p className="mt-0.5 text-[13px] text-white/60">
            Review submitted company expenses, verify receipts, and manage
            approval workflows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Date range"
            value={range}
            onChange={(event) => { setRange(event.target.value); setPage(0); }}
            className="h-9 rounded-lg border border-white/[.13] bg-[#171a1c] px-3 text-[13px] text-white/90 outline-none"
          >
            <option>Last 30 Days</option>
            <option>Last 90 Days</option>
            <option>All Time</option>
          </select>
          <button
            data-workspace-button="secondary"
            onClick={exportCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[.14] bg-[#171a1c] px-3 text-[13px] hover:bg-white/[.08]"
          >
            <Icon name="download" />
            Export CSV
          </button>
          <button
            data-workspace-button="primary"
            onClick={() => router.push(`${expenseBase}/add`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-3 text-[13px] font-semibold text-white hover:brightness-110"
          >
            <Icon name="plus" />
            Add Expense
          </button>
        </div>
      </div>
      {notice && (
        <div
          role="status"
          className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200"
        >
          {notice}
        </div>
      )}
      {onlyUnpaid && <p className="mb-3 text-sm">Showing approved expenses with a reimbursement balance.{" "}
        <button type="button" className="underline" onClick={() => { setOnlyUnpaid(false); setPage(0); }}>Clear payment filter</button>
      </p>}
      <section className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Submitted Expense Value",
            value: money(totalAmount),
            detail: range,
            color: "violet",
            icon: "▤",
          },
          {
            title: "Pending Approvals",
            value: String(counts["Pending Approval"]),
            detail: `${money(pendingAmount)} awaiting review`,
            color: "amber",
            icon: "◷",
          },
          {
            title: "Approved Expense Value",
            value: money(approvedAmount),
            detail: `${counts.Approved} verified claims`,
            color: "green",
            icon: "✓",
          },
          {
            title: "Rejected / Flagged",
            value: String(counts.Rejected),
            detail: `${money(periodExpenses.filter((item) => item.status === "Rejected").reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100)} returned for revision`,
            color: "red",
            icon: "⚠",
          },
        ].map((card) => (
          <div
            key={card.title}
            className={`${panel} flex min-h-[100px] items-center gap-3 p-3.5`}
          >
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xl ${card.color === "green" ? "bg-emerald-500/15 text-emerald-300" : card.color === "amber" ? "bg-amber-500/15 text-amber-300" : card.color === "red" ? "bg-red-500/15 text-red-300" : "bg-violet-500/15 text-violet-300"}`}
            >
              {card.icon}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] text-white/60">{card.title}</p>
              <p className="mt-0.5 text-[23px] font-semibold leading-7">
                {card.value}
              </p>
              <span
                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${card.color === "green" ? "bg-emerald-500/10 text-emerald-300" : card.color === "amber" ? "bg-amber-500/10 text-amber-300" : card.color === "red" ? "bg-red-500/10 text-red-300" : "bg-violet-500/10 text-violet-300"}`}
              >
                {card.detail}
              </span>
            </div>
          </div>
        ))}
      </section>
      <section className={`${panel} overflow-hidden`}>
        <div className="flex flex-col gap-3 border-b border-white/[.1] px-3 pt-2 sm:px-4">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((item) => (
              <button
                key={item}
                onClick={() => {
                  setTab(item);
                  setOnlyUnpaid(false);
                  setPage(0);
                }}
                className={`relative whitespace-nowrap px-2.5 py-2.5 text-[12px] transition ${tab === item ? "text-white" : "text-white/60 hover:text-white"}`}
              >
                {item} ({counts[item]})
                {tab === item && (
                  <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#35c99a]" />
                )}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center">
            <label className="flex h-[34px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/[.13] bg-[#121516] px-2.5 text-white/50 focus-within:border-emerald-400/50 sm:max-w-[320px]">
              <Icon name="search" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Search expense, employee, or ID..."
                className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-white/45"
              />
            </label>
            <div className="flex gap-2 sm:ml-auto">
              <select
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(0);
                }}
                aria-label="Filter by category"
                className="h-[34px] min-w-0 flex-1 rounded-lg border border-white/[.13] bg-[#171a1c] px-2.5 text-[12px] text-white/85 outline-none sm:w-[145px]"
              >
                <option>All Categories</option>
                {categories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <select
                value={employee}
                onChange={(event) => {
                  setEmployee(event.target.value);
                  setPage(0);
                }}
                aria-label="Filter by employee"
                className="h-[34px] min-w-0 flex-1 rounded-lg border border-white/[.13] bg-[#171a1c] px-2.5 text-[12px] text-white/85 outline-none sm:w-[145px]"
              >
                <option>All Employees</option>
                {employees.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="h-8 bg-white/[.045] text-[11px] text-white/60">
                <th className="px-3 font-medium">Expense &amp; ID</th>
                <th className="px-3 font-medium">Category</th>
                <th className="px-3 font-medium">Submitted By</th>
                <th className="px-3 font-medium">Date</th>
                <th className="px-3 text-center font-medium">Receipt</th>
                <th className="px-3 text-right font-medium">Amount</th>
                <th scope="col" className="whitespace-nowrap px-3 font-medium">Approval status</th>
                <th scope="col" className="whitespace-nowrap px-3 font-medium" title="Reimbursement payment status">Payment status</th>
                <th className="px-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((expense) => (
                <tr
                  key={expense.id}
                  className="h-[50px] border-t border-white/[.09] text-white/90 hover:bg-white/[.025]"
                >
                  <td className="px-3">
                    <span className="block font-medium">
                      {expense.description}
                    </span>
                    <span className="text-[10px] text-white/50">
                      {expense.id}
                    </span>
                  </td>
                  <td className="px-3 text-white/75">{expense.category}</td>
                  <td className="px-3">
                    {expense.submittedBy || "Workspace Owner"}
                  </td>
                  <td className="whitespace-nowrap px-3">
                    {dateLabel(expense.date)}
                  </td>
                  <td className="px-3 text-center">
                    <button
                      type="button"
                      aria-label={`View expense ${expense.id}`}
                      onClick={() => router.push(`${expenseBase}/${encodeURIComponent(expense.id)}`)}
                      title="View expense details"
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/[.08] ${expense.receiptName ? "text-red-400" : "text-white/35"}`}
                    >
                      <Icon name="file" />
                    </button>
                  </td>
                  <td className="whitespace-nowrap px-3 text-right font-medium">
                    {money(expense.amount)}
                  </td>
                  <td className="px-3">
                    <span
                      className={`rounded-full px-2 py-1 text-[10px] ${statusClasses[expense.status]}`}
                    >
                      {expense.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3">
                    <span className={`rounded-full px-2 py-1 text-[10px] ${expense.reimbursement ? statusClasses.Approved : expense.reimbursable ? statusClasses.Pending : "bg-white/[.06] text-white/55"}`}>
                      {paymentStatus(expense, transactions)}
                    </span>
                  </td>
                  <td className="px-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {expense.status === "Pending" ? (
                        expense.submittedBy?.includes("Finance Manager") ? (
                          <span
                            title="Self-submitted expenses require owner review"
                            className="whitespace-nowrap rounded-md bg-white/[.07] px-2 py-1 text-[10px] text-white/55"
                          >
                            ⌑ Self-Submitted (Owner Review)
                          </span>
                        ) : (
                          <>
                            <button
                              data-workspace-button="primary"
                              onClick={() => updateStatus(expense, "Approved")}
                              className="h-7 rounded-md bg-[#28c694] px-2.5 text-[11px] font-[600] text-white hover:brightness-110"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => setReason(expense)}
                              className="h-7 rounded-md bg-[#a83935] px-2.5 text-[11px] font-[600] text-white hover:bg-[#c34741]"
                            >
                              Reject
                            </button>
                            <button
                              aria-label={`View ${expense.id}`}
                              onClick={() => router.push(`${expenseBase}/${encodeURIComponent(expense.id)}`)}
                              className="grid h-7 w-7 place-items-center rounded-md text-white/65 hover:bg-white/[.08]"
                            >
                              <Icon name="eye" />
                            </button>
                          </>
                        )
                      ) : (
                        <button
                          onClick={() => router.push(`${expenseBase}/${encodeURIComponent(expense.id)}`)}
                          className="inline-flex items-center gap-1 text-[11px] text-white/80 hover:text-white"
                        >
                          <Icon name="eye" />
                          {expense.status === "Rejected"
                            ? "View Reason"
                            : "View Details"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-white/55"
                  >
                    No expenses match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.1] px-3 py-2.5 text-[10px] text-white/55 sm:px-4">
          <span>
            Showing {filtered.length ? page * pageSize + 1 : 0}–
            {Math.min((page + 1) * pageSize, filtered.length)} of {counts[tab]}{" "}
            {tab.toLowerCase()} expenses
          </span>
          <div className="flex items-center gap-1">
            <button
              data-workspace-button="secondary"
              onClick={() => setPage(0)}
              disabled={page === 0}
              aria-label="First page"
              className="grid h-7 w-7 place-items-center rounded border border-white/10 disabled:opacity-30"
            >
              «
            </button>
            <button
              data-workspace-button="secondary"
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              disabled={page === 0}
              aria-label="Previous page"
              className="grid h-7 w-7 place-items-center rounded border border-white/10 disabled:opacity-30"
            >
              ‹
            </button>
            <span className="px-2">
              {page + 1}/{pageCount}
            </span>
            <button
              data-workspace-button="secondary"
              onClick={() =>
                setPage((value) => Math.min(pageCount - 1, value + 1))
              }
              disabled={page >= pageCount - 1}
              aria-label="Next page"
              className="grid h-7 w-7 place-items-center rounded border border-white/10 disabled:opacity-30"
            >
              ›
            </button>
            <button
              data-workspace-button="secondary"
              onClick={() => setPage(pageCount - 1)}
              disabled={page >= pageCount - 1}
              aria-label="Last page"
              className="grid h-7 w-7 place-items-center rounded border border-white/10 disabled:opacity-30"
            >
              »
            </button>
          </div>
        </div>
      </section>

      {receipt && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReceipt(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="receipt-title"
            className="w-full max-w-md rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 id="receipt-title" className="font-semibold">
                  Expense receipt
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  {receipt.id} · {receipt.description}
                </p>
              </div>
              <button
                onClick={() => setReceipt(null)}
                aria-label="Close"
                className="rounded p-1 text-white/60 hover:bg-white/10"
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="mt-5 rounded-lg border border-white/10 bg-black/15 p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-red-500/10 text-red-300">
                  <Icon name="file" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm">
                    {receipt.receiptName || "Receipt not attached"}
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    {dateLabel(receipt.date)} · {money(receipt.amount)}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-5 text-white/60">
                {receipt.notes || "Receipt record is attached to this expense."}
              </p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                data-workspace-button="secondary"
                onClick={() => setReceipt(null)}
                className="h-9 rounded-lg border border-white/15 px-4 text-sm hover:bg-white/[.06]"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
      {reason && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setReason(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-title"
            className="w-full max-w-md rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 id="reject-title" className="font-semibold">
                  {reason.status === "Rejected"
                    ? "Expense rejection reason"
                    : "Reject expense"}
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  {reason.id} · {reason.description}
                </p>
              </div>
              <button
                onClick={() => setReason(null)}
                aria-label="Close"
                className="rounded p-1 text-white/60 hover:bg-white/10"
              >
                <Icon name="close" />
              </button>
            </div>
            {reason.status === "Rejected" ? (
              <p className="mt-4 rounded-lg bg-white/[.04] p-3 text-sm text-white/75">
                {reason.notes || "Returned for revision by Finance Manager."}
              </p>
            ) : (
              <>
                <p className="mt-4 text-sm text-white/65">
                  Reject this submission and return it to the employee?
                </p>
                <label className="mt-3 block text-xs text-white/70">
                  Reason
                  <textarea
                    id="rejection-reason"
                    rows={3}
                    autoFocus
                    required
                    className="mt-1 block w-full rounded-lg border border-white/15 bg-[#101313] p-3 text-sm text-white outline-none focus:border-red-400/60"
                    placeholder="Add a reason for revision"
                  />
                </label>
              </>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                onClick={() => setReason(null)}
                className="h-9 rounded-lg border border-white/15 px-4 text-sm hover:bg-white/[.06]"
              >
                Cancel
              </button>
              {reason.status !== "Rejected" && (
                <button
                  onClick={async () => {
                    const field = document.getElementById(
                      "rejection-reason",
                    ) as HTMLTextAreaElement | null;
                    const note = field?.value.trim();
                    if (!note) {
                      field?.focus();
                      return;
                    }
                    if (!(await saveExpenses(
                      expenses.map((item) =>
                        item.id === reason.id
                          ? {
                              ...item,
                              status: "Rejected",
                              notes: note,
                              approvalTrail: [
                                {
                                  event: "Returned for revision",
                                  by: "Finance Manager",
                                  at: new Date().toISOString(),
                                },
                                ...(item.approvalTrail || []),
                              ],
                            }
                          : item,
                      ),
                    ))) return;
                    setReason(null);
                    setNotice(`${reason.id} returned for revision.`);
                    window.setTimeout(() => setNotice(""), 2800);
                  }}
                  className="h-9 rounded-lg bg-[#a83935] px-4 text-sm font-[600] text-white hover:bg-[#c34741]"
                >
                  Reject Expense
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
