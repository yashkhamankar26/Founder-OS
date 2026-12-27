"use client";

import Link from "next/link";
import { FinanceExpensePayment } from "@/components/finance/finance-expense-payment";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  readExpenses,
  saveExpenses,
  subscribeToExpenses,
  type ExpenseStatus,
  type StoredExpense,
} from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { useExpenseReceipt } from "./use-expense-receipt";

const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;
const emptyExpenses: StoredExpense[] = [];
const statusStyles: Record<ExpenseStatus, string> = {
  Approved: "bg-[#1d5236] text-[#78d59b]",
  Pending: "bg-[#624817] text-[#f4d079]",
  Rejected: "bg-[#5a2928] text-[#f28b84]",
};
function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function timeLabel(value: string) {
  const date = new Date(value);
  return `${dateLabel(value)} · ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
}

function ArrowLeftIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
    >
      <path
        d="m10 3-5 5 5 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
    >
      <path
        d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3.5 10.5v2h9v-2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
    >
      <path
        d="m9.5 3.5 3 3M2.5 13.5l3-.6 7.7-7.7a1.4 1.4 0 0 0-2-2l-7.7 7.7-.6 2.6Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
    >
      <path
        d="M2.5 4.5h11M6 4.5V2.8h4v1.7m2-0-.6 9h-6.8l-.6-9M6.5 7v4m3-4v4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="pointer-events-none absolute right-[10px] top-1/2 h-4 w-4 -translate-y-1/2 text-white/65"
      fill="none"
    >
      <path
        d="m4 6 4 4 4-4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function ReceiptPreview({ url, preview, expenseId }: {
  url: string;
  preview: "pdf" | "image" | null;
  expenseId: string;
}) {
  const [failed, setFailed] = useState(false);
  const description = `Receipt for ${expenseId}`;
  if (preview === "pdf" && !failed) {
    return (
      <iframe title={description} src={url} onError={() => setFailed(true)} className="h-[190px] w-full bg-white" />
    );
  }
  if (preview === "image" && !failed) {
    return (
      <Image src={url} alt={description} width={600} height={190} unoptimized onError={() => setFailed(true)} className="h-[190px] w-full object-contain" />
    );
  }
  return <p className="p-4 text-sm text-white/65">Preview unavailable. Download the receipt to open it.</p>;
}

function MetaCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-r border-white/[0.1] px-3 py-2.5 last:border-r-0">
      <p className="text-[11px] text-white/50">{label}</p>
      <p className="mt-1 text-[12px] font-semibold text-white/90">{value}</p>
    </div>
  );
}

export default function ExpenseDetailsPage({
  expenseId,
  workspace = "owner",
}: {
  expenseId: string;
  workspace?: "owner" | "admin" | "finance";
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const expenseListPath = `/${encodeURIComponent(orgSlug)}/${workspace}/expenses`;
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    readExpenses,
    () => emptyExpenses,
  );
  const expense = expenses.find((item) => String(item.id) === expenseId);
  const receipt = useExpenseReceipt(expense, orgSlug);
  const [pendingReview, setPendingReview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);

  if (!expense) {
    return (
      <OwnerWorkspacePage
        showNavbar={workspace === "owner"}
        activePage="Expenses"
        title="Expense not found"
        description={`No expense record exists for ${expenseId}.`}
      >
        {workspace === "finance" && (
          <p className="mb-3 text-xs text-white/55">Finance Dashboard&nbsp; / &nbsp;Expenses &amp; Approvals&nbsp; / &nbsp;Not Found</p>
        )}
        <Link
          data-workspace-button="secondary"
          href={expenseListPath}
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm text-white/75 hover:bg-white/5"
        >
          <ArrowLeftIcon />
          Back to Expenses
        </Link>
      </OwnerWorkspacePage>
    );
  }
  const currentExpense: StoredExpense = expense;

  const lineItems = expense.lineItems?.length
    ? expense.lineItems
    : [
        {
          description: expense.description,
          hsn: "—",
          baseAmount: expense.amount,
          gstRate: 0,
        },
      ];
  const subtotal = lineItems.reduce((sum, line) => sum + line.baseAmount, 0);
  const tax = lineItems.reduce(
    (sum, line) => sum + (line.baseAmount * line.gstRate) / 100,
    0,
  );
  const total = Math.round(subtotal + tax);
  const activity = expense.approvalTrail?.length
    ? expense.approvalTrail
    : [
        {
          event: `Expense ${expense.status.toLowerCase()}`,
          by: expense.submittedBy ?? "Workspace Owner",
          at: `${expense.date}T12:00:00`,
        },
        {
          event: `Expense #${expense.id} created`,
          by: expense.submittedBy ?? "Employee",
          at: `${expense.date}T09:00:00`,
        },
      ];
  const receiptDownload = receipt.status === "ready" && (
    <a
      data-workspace-button="secondary"
      href={receipt.url}
      download={receipt.name}
      className="expense-no-print inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
    >
      <DownloadIcon />
      Download Receipt
    </a>
  );

  async function recordActivity(status: ExpenseStatus, event: string) {
    const updated: StoredExpense = {
      ...currentExpense,
      status,
      approvalTrail: [
        { event, by: "Workspace Owner", at: new Date().toISOString() },
        ...(currentExpense.approvalTrail ?? []),
      ],
    };
    if (!(await saveExpenses(
      expenses.map((item) => (item.id === currentExpense.id ? updated : item)),
    ))) return;
    setPendingReview(false);
  }

  async function removeExpense() {
    if (!(await saveExpenses(expenses.filter((item) => item.id !== currentExpense.id)))) return;
    router.push(expenseListPath);
  }

  async function recordReimbursement() {
    setRecordingPayment(true);
    try {
      await saveExpenses(expenses.map((item) => item.id === currentExpense.id ? { ...item, recordReimbursement: true } : item));
    } finally {
      setRecordingPayment(false);
    }
  }

  const tagClass = statusStyles[expense.status];
  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #expense-print,
          #expense-print * {
            visibility: visible !important;
          }
          #expense-print {
            position: absolute;
            inset: 0;
            width: 100%;
            color: #111 !important;
            background: white !important;
          }
          #expense-print * {
            color: #111 !important;
            border-color: #bbb !important;
            background-color: white !important;
          }
          .expense-no-print {
            display: none !important;
          }
        }
      `}</style>
      <OwnerWorkspacePage
        showNavbar={workspace === "owner"}
        activePage="Expenses"
        breadcrumbExtra={`#${expense.id}`}
        title={
          <span className="flex flex-wrap items-center gap-2">
            Expense #{expense.id}
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${tagClass}`}
            >
              {expense.status}
            </span>
          </span>
        }
        description={`Recorded on ${dateLabel(expense.date)} · ${expense.description}`}
        actions={
          <>
            {receiptDownload}
            <Link
              data-workspace-button="secondary"
              href={`${expenseListPath}/${expense.id}/edit`}
              className="expense-no-print inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
            >
              <EditIcon />
              Edit Expense
            </Link>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="expense-no-print inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-[#b65c57]/60 bg-[#351f1f] px-3 text-[12px] text-[#e5827c] hover:bg-[#512624] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5827c]"
            >
              <TrashIcon />
              Delete Expense
            </button>
          </>
        }
      >
        {workspace === "finance" && (
          <div className="mb-4">
            <p className="mb-2 text-xs text-white/55">Finance Dashboard&nbsp; / &nbsp;Expenses &amp; Approvals&nbsp; / &nbsp;#{expense.id}</p>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold">Expense #{expense.id} <span className={`ml-1 rounded-full px-2.5 py-1 text-xs font-medium ${tagClass}`}>{expense.status}</span></h1>
                <p className="mt-1 text-sm text-white/60">Recorded on {dateLabel(expense.date)} · {expense.description}</p>
              </div>
              {receiptDownload}
            </div>
          </div>
        )}
        {workspace === "admin" && (
          <div className="mb-4">
            <p className="mb-3 text-xs text-white/55">Dashboard&nbsp; / &nbsp;Expenses&nbsp; / &nbsp;#{expense.id}</p>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold">Expense #{expense.id} <span className={`ml-1 rounded-full px-2.5 py-1 text-xs font-medium ${tagClass}`}>{expense.status}</span></h1>
                <p className="mt-1 text-sm text-white/60">Recorded on {dateLabel(expense.date)} · {expense.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {receiptDownload}
                <Link data-workspace-button="secondary" href={`${expenseListPath}/${expense.id}/edit`} className="expense-no-print inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-xs hover:bg-white/[0.06]"><EditIcon /> Edit Expense</Link>
                <button type="button" onClick={() => setConfirmDelete(true)} className="expense-no-print inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-[#b65c57]/60 bg-[#351f1f] px-3 text-xs text-[#e5827c] hover:bg-[#512624]"><TrashIcon /> Delete Expense</button>
              </div>
            </div>
          </div>
        )}
        <div className="expense-no-print mb-3">
          <Link
            data-workspace-button="secondary"
            href={expenseListPath}
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] text-white/85 hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
          >
            <ArrowLeftIcon />
            Back to Expenses
          </Link>
          {expense.reimbursement && (
            <span className="ml-3 text-sm text-emerald-300">
              Reimbursed {money(expense.reimbursement.amount)} on {dateLabel(expense.reimbursement.paidAt.slice(0, 10))}
            </span>
          )}
          {workspace === "owner" && expense.status === "Approved" && expense.reimbursable && expense.amount > 0 && !expense.reimbursement && (
            <button data-workspace-button="primary" type="button" onClick={recordReimbursement} disabled={recordingPayment}
              title="Record a reimbursement payment that has already been made"
              className="ml-3 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-sm text-emerald-200 disabled:opacity-50">
              {recordingPayment ? "Recording…" : "Mark reimbursement as paid"}
            </button>
          )}
        </div>
        {workspace === "finance" && expense.status === "Approved" && expense.reimbursable && <FinanceExpensePayment expense={expense} />}
        <div
          id="expense-print"
          className="grid items-start gap-[14px] xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.7fr)]"
        >
          <section className="min-w-0 rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
            <h2 className="text-[17px] font-semibold">
              Expense Record &amp; Breakdown
            </h2>
            <div className="mt-3 overflow-hidden rounded-[9px] border border-white/[0.12]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/[0.1] px-3 py-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-[#262b30] text-[9px] font-bold text-white/90">
                  {(expense.vendor ?? "Expense").slice(0, 3).toUpperCase()}
                </span>
                <strong className="text-[13px]">{expense.description}</strong>
                <span className="rounded-full bg-[#245181] px-2.5 py-1 text-[11px] text-[#b9dcff]">
                  {expense.category}
                </span>
                <span className="text-[12px] text-white/80">
                  {expense.method}
                  {expense.paymentAccount ? ` (${expense.paymentAccount})` : ""}
                </span>
                <span className="ml-auto text-[12px] text-white/50">
                  {expense.recurring ? "Recurring · Monthly" : "One-time"}
                </span>
              </div>
              <div className="grid grid-cols-2 border-b border-white/[0.1] sm:grid-cols-4">
                <MetaCell
                  label="Vendor GSTIN"
                  value={expense.vendorGstin ?? "—"}
                />
                <MetaCell
                  label="Invoice / Bill Number"
                  value={expense.billNumber ?? "—"}
                />
                <MetaCell
                  label="Expense Date"
                  value={dateLabel(expense.date)}
                />
                <MetaCell
                  label="Billing Cycle"
                  value={
                    expense.billingCycle ??
                    (expense.recurring ? dateLabel(expense.date) : "One-time")
                  }
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3">
                <MetaCell
                  label="Submitted By"
                  value={expense.submittedBy ?? "Workspace Owner"}
                />
                <MetaCell
                  label="Reimbursable"
                  value={expense.reimbursable ? "Yes" : "No"}
                />
                <MetaCell label="Approval Status" value={expense.status} />
              </div>
            </div>
            <div className="mt-4 overflow-x-auto rounded-[9px] border border-white/[0.1]">
              <table className="w-full min-w-[560px] text-left text-[12px]">
                <thead className="bg-white/[0.07] text-white/55">
                  <tr>
                    <th className="px-3 py-2 font-medium">Description</th>
                    <th className="px-3 py-2 font-medium">HSN/SAC</th>
                    <th className="px-3 py-2 text-right font-medium">
                      Base Amount
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      GST ({lineItems[0]?.gstRate ?? 0}%)
                    </th>
                    <th className="px-3 py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((line, index) => {
                    const gst = (line.baseAmount * line.gstRate) / 100;
                    return (
                      <tr
                        key={`${line.description}-${index}`}
                        className="border-t border-white/[0.08]"
                      >
                        <td className="px-3 py-2.5">{line.description}</td>
                        <td className="px-3 py-2.5">{line.hsn}</td>
                        <td className="px-3 py-2.5 text-right">
                          {money(line.baseAmount)}
                        </td>
                        <td className="px-3 py-2.5 text-right">{money(gst)}</td>
                        <td className="px-3 py-2.5 text-right">
                          {money(line.baseAmount + gst)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-white/[0.1]">
                  <tr>
                    <td colSpan={3} />
                    <td className="px-3 py-2 text-right text-white/65">
                      Subtotal (Base)
                    </td>
                    <td className="px-3 py-2 text-right">{money(subtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={3} />
                    <td className="px-3 py-2 text-right text-white/65">
                      Input Tax Credit (GST)
                    </td>
                    <td className="px-3 py-2 text-right">{money(tax)}</td>
                  </tr>
                  <tr className="border-t border-white/[0.1] text-[15px] font-bold">
                    <td colSpan={3} />
                    <td className="px-3 py-2.5 text-right">
                      Total{" "}
                      {expense.reimbursement ? "Reimbursed" : expense.status === "Approved" ? "Approved" : "Requested"}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#58ca98]">
                      {money(expense.amount || total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <label className="mt-4 block text-[12px] text-white/55">
              Notes &amp; Memo
              <textarea
                readOnly
                value={
                  expense.notes ||
                  (expense.id === "EXP-2084"
                    ? "Auto-debited from HDFC Corporate Card ••9104. Eligible for monthly GST ITC claim."
                    : "No notes added.")
                }
                rows={2}
                className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-[#181919] px-3 py-2 text-[12px] leading-5 text-white/85 outline-none"
              />
            </label>
            {expense.status === "Pending" && (
              <div className="expense-no-print mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#c39135]/25 bg-[#2a2419]/60 p-3">
                <span className="mr-auto text-xs text-[#f4d079]">
                  This expense needs owner review
                </span>
                <button
                  data-workspace-button="primary"
                  type="button"
                  onClick={() =>
                    recordActivity("Approved", "Approved by Workspace Owner")
                  }
                  className="rounded-md bg-[#1d5236] px-3 py-1.5 text-xs text-[#9ce0b4] hover:bg-[#286c45] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() =>
                    recordActivity("Rejected", "Rejected by Workspace Owner")
                  }
                  className="rounded-md bg-[#5a2928] px-3 py-1.5 text-xs text-[#f28b84] hover:bg-[#713330] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5827c]"
                >
                  Reject
                </button>
                <button
                  data-workspace-button="secondary"
                  type="button"
                  onClick={async () => {
                    setPendingReview(true);
                    if (!(await saveExpenses(
                      expenses.map((item) =>
                        item.id === expense.id
                          ? {
                              ...item,
                              approvalTrail: [
                                {
                                  event: "Kept pending for later review",
                                  by: "Workspace Owner",
                                  at: new Date().toISOString(),
                                },
                                ...(item.approvalTrail ?? []),
                              ],
                            }
                          : item,
                      ),
                    ))) return;
                  }}
                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/75 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
                >
                  Keep Pending
                </button>
                {pendingReview && (
                  <div className="relative">
                    <select
                      aria-label="Choose approve or reject"
                      defaultValue=""
                      onChange={(event) => {
                        if (event.target.value === "Approved") {
                          recordActivity(
                            "Approved",
                            "Approved after pending review",
                          );
                        }
                        if (event.target.value === "Rejected") {
                          recordActivity(
                            "Rejected",
                            "Rejected after pending review",
                          );
                        }
                      }}
                      className="h-8 appearance-none rounded-md border border-white/15 bg-[#171818] py-0 pl-2 pr-9 text-xs text-white focus:border-[#31bd79]"
                    >
                      <option value="" disabled>
                        Choose approve or reject…
                      </option>
                      <option value="Approved">Approve</option>
                      <option value="Rejected">Reject</option>
                    </select>
                    <SelectChevron />
                  </div>
                )}
              </div>
            )}
          </section>
          <aside className="grid gap-[14px]">
            <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
              <h2 className="text-[17px] font-semibold">
                Attached Receipt &amp; Proof
              </h2>
              <div className="mt-3 overflow-hidden rounded-[9px] border border-white/[0.12] bg-[#171818]">
                {receipt.status === "absent" && (
                  <p className="p-4 text-sm text-white/65">No receipt attached to this expense.</p>
                )}
                {receipt.status === "loading" && (
                  <p role="status" className="p-4 text-sm text-white/65">Loading receipt…</p>
                )}
                {receipt.status === "unavailable" && (
                  <div className="p-4 text-sm">
                    <p role="status" className="text-white/65">{receipt.error}</p>
                    <button type="button" onClick={receipt.retry} className="mt-2 text-emerald-200 underline">Retry</button>
                  </div>
                )}
                {receipt.status === "ready" && (
                  <>
                    <ReceiptPreview key={receipt.url} url={receipt.url} preview={receipt.preview} expenseId={expenseId} />
                    <div className="flex items-center justify-between gap-2 border-t border-white/[0.1] px-3 py-2 text-xs">
                      <span className="truncate" title={receipt.name}>{receipt.name}</span>
                      <span className="shrink-0 text-white/55">{receipt.size < 1024 ? `${receipt.size} B` : `${(receipt.size / 1024).toLocaleString("en-IN", { maximumFractionDigits: 1 })} KB`}</span>
                    </div>
                    <div className="expense-no-print flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] px-3 py-2 text-sm">
                      {receipt.preview && (
                        <a href={receipt.url} target="_blank" rel="noreferrer" className="text-white/75 hover:text-white">
                          {receipt.preview === "pdf" ? "Open PDF" : "Open image"}
                        </a>
                      )}
                      <a href={receipt.url} download={receipt.name} className="inline-flex items-center gap-1 text-white/75 hover:text-white">
                        <DownloadIcon />
                        Download
                      </a>
                    </div>
                  </>
                )}
              </div>
            </section>
            <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
              <h2 className="text-[17px] font-semibold">
                Approval &amp; Audit Trail
              </h2>
              <ol className="mt-4 space-y-0">
                {activity.map((item, index) => (
                  <li
                    key={`${item.event}-${item.at}-${index}`}
                    className="relative flex gap-3 pb-3 last:pb-0"
                  >
                    <span
                      className={`relative mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 && expense.status === "Approved" ? "bg-[#48c78e]" : index === 0 && expense.status === "Rejected" ? "bg-[#e27770]" : "bg-white/40"}`}
                    >
                      {index < activity.length - 1 && (
                        <span className="absolute left-1/2 top-3 h-[calc(100%+12px)] w-px -translate-x-1/2 bg-white/20" />
                      )}
                    </span>
                    <div>
                      <p
                        className={`text-[12px] ${index === 0 && expense.status === "Approved" ? "text-[#66c990]" : "text-white/90"}`}
                      >
                        {item.event}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/50">
                        {timeLabel(item.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </OwnerWorkspacePage>
      {confirmDelete && (
        <div className="expense-no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            className="w-full max-w-[390px] rounded-xl border border-white/10 bg-[#1b1c1c] p-5 shadow-2xl"
          >
            <h2 id="delete-expense-title" className="text-lg font-semibold">
              Delete expense?
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Delete expense #{expense.id} for {money(expense.amount)}? This
              cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={removeExpense}
                className="rounded-lg bg-[#a43c38] px-4 py-2 text-sm font-medium hover:bg-[#bf4943]"
              >
                Delete Expense
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
