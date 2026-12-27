"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  readTransactions,
  saveTransactions,
  subscribeToTransactions,
  type StoredTransaction,
} from "../transaction-store";

type Kind = "Income" | "Expense";
type TxStatus = "Completed" | "Pending" | "Failed";
type Transaction = StoredTransaction;
const categories: Record<Kind, string[]> = {
  Income: ["Client Payment", "Other Income"],
  Expense: [
    "Cloud & Hosting",
    "Software",
    "Payroll",
    "Marketing",
    "Operations",
  ],
};
const emptyTransactions: Transaction[] = [];
const paymentMethods = [
  "NEFT",
  "UPI",
  "Razorpay",
  "Corporate Card",
  "Bank Transfer",
  "Cash",
];
const fieldClass =
  "mt-[6px] h-[41px] w-full rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[11px] text-[13px] text-white outline-none transition placeholder:text-white/40 focus:border-[#22c58b] focus:ring-2 focus:ring-[#20b987]/15";
const formatMoney = (amount: number) =>
  `₹${Math.abs(amount).toLocaleString("en-IN")}`;

export default function AddTransactionRoute() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const transactionsPath = `/${encodeURIComponent(orgSlug)}/owner/transactions`;
  const transactions = useSyncExternalStore(
    subscribeToTransactions,
    () => readTransactions(),
    () => emptyTransactions,
  );
  const [kind, setKind] = useState<Kind>("Income");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Client Payment");
  const [method, setMethod] = useState("NEFT");
  const [status, setStatus] = useState<TxStatus>("Completed");
  const [reference, setReference] = useState("");
  const [linkedRecord, setLinkedRecord] = useState("");
  const [notes, setNotes] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [dateTime, setDateTime] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const numericAmount = Number(amount) || 0;
  const signedAmount = kind === "Income" ? numericAmount : -numericAmount;
  const cashBalance = transactions
    .filter((transaction) => transaction.status === "Completed")
    .reduce((balance, transaction) => balance + transaction.amount, 0);
  const projectedBalance =
    cashBalance + (status === "Completed" ? signedAmount : 0);

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      !description.trim() ||
      !dateTime
    )
      return;
    const parsedDate = new Date(dateTime);
    const transaction: Transaction = {
      id: Date.now(),
      date: parsedDate.toLocaleString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      description: description.trim(),
      category,
      method,
      status,
      amount: signedAmount,
      kind,
      reference: reference.trim(),
      linkedRecord,
      notes: notes.trim(),
      receiptName: receiptName || undefined,
    };

    try {
      const current = readTransactions();
      if (!(await saveTransactions([transaction, ...current]))) return;
      router.push(transactionsPath);
    } catch {
      window.alert(
        "The transaction could not be saved in this browser. Please check available storage and try again.",
      );
    }
  }

  const actions = (
    <Link
      href={transactionsPath}
      className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] text-white/85 transition hover:bg-white/[0.06]"
    >
      <span aria-hidden="true">←</span> Back to Transactions
    </Link>
  );

  return (
    <OwnerWorkspacePage
      activePage="Transactions"
      title="Add Transaction"
      description="Record a new incoming client payment or outgoing business expense."
      actions={actions}
    >
      <form
        onSubmit={saveTransaction}
        className="grid items-start gap-[12px] xl:grid-cols-[1.55fr_0.85fr]"
      >
        <section className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[16px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
          <h2 className="text-[17px] font-semibold">Transaction Details</h2>
          <div className="mt-[14px] grid grid-cols-2 overflow-hidden rounded-[8px] border border-white/[0.15] p-[3px]">
            {(["Income", "Expense"] as Kind[]).map((transactionKind) => (
              <button
                key={transactionKind}
                type="button"
                aria-pressed={kind === transactionKind}
                onClick={() => {
                  setKind(transactionKind);
                  setCategory(
                    transactionKind === "Income"
                      ? "Client Payment"
                      : "Operations",
                  );
                }}
                className={`h-[36px] rounded-[6px] text-[13px] transition ${kind === transactionKind ? "bg-[#1e4534] font-medium text-[#59d99a]" : "text-white/60 hover:bg-white/[0.04] hover:text-white"}`}
              >
                {transactionKind === "Income" ? "Income (+)" : "Expense (-)"}
              </button>
            ))}
          </div>

          <div className="mt-[16px] grid gap-[13px] sm:grid-cols-2">
            <label className="text-[12px] font-medium text-white/85 sm:col-span-2">
              Description
              <input
                required
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={
                  kind === "Income"
                    ? "e.g. Client invoice payment"
                    : "e.g. Cloud hosting payment"
                }
                className={fieldClass}
              />
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Amount (INR)
              <div className="relative mt-[6px]">
                <span className="absolute left-[11px] top-1/2 -translate-y-1/2 text-[13px] text-white/50">
                  ₹
                </span>
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  className={`${fieldClass} mt-0 pl-7`}
                />
              </div>
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Date &amp; time
              <input
                required
                type="datetime-local"
                value={dateTime}
                onChange={(event) => setDateTime(event.target.value)}
                className={fieldClass}
              />
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={fieldClass}
              >
                {categories[kind].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Payment method
              <select
                value={method}
                onChange={(event) => setMethod(event.target.value)}
                className={fieldClass}
              >
                {paymentMethods.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as TxStatus)}
                className={fieldClass}
              >
                {["Completed", "Pending", "Failed"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="text-[12px] font-medium text-white/85">
              Reference ID{" "}
              <span className="font-normal text-white/40">(optional)</span>
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Enter reference ID"
                className={fieldClass}
              />
            </label>
            <label className="text-[12px] font-medium text-white/85 sm:col-span-2">
              Link to record{" "}
              <span className="font-normal text-white/40">(optional)</span>
              <select
                value={linkedRecord}
                onChange={(event) => setLinkedRecord(event.target.value)}
                className={fieldClass}
              >
                <option value="">No linked record</option>
                <option>Client invoice</option>
                <option>Expense request</option>
                <option>Reimbursement</option>
                <option>Other</option>
              </select>
            </label>
            <label className="text-[12px] font-medium text-white/85 sm:col-span-2">
              Notes{" "}
              <span className="font-normal text-white/40">(optional)</span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                placeholder="Add any extra details..."
                className="mt-[6px] w-full resize-y rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[11px] py-[9px] text-[13px] text-white outline-none placeholder:text-white/40 focus:border-[#22c58b] focus:ring-2 focus:ring-[#20b987]/15"
              />
            </label>
            <label className="text-[12px] font-medium text-white/85 sm:col-span-2">
              Receipt attachment{" "}
              <span className="font-normal text-white/40">(optional)</span>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(event) =>
                  setReceiptName(event.target.files?.[0]?.name ?? "")
                }
                className="mt-[6px] block w-full rounded-[7px] border border-dashed border-white/[0.16] bg-[#191a1a] px-[11px] py-[10px] text-[12px] text-white/65 file:mr-3 file:rounded file:border-0 file:bg-white/[0.08] file:px-2 file:py-1 file:text-xs file:text-white"
              />
              {receiptName && (
                <span className="mt-1 block text-[11px] text-[#72d69a]">
                  Selected: {receiptName}
                </span>
              )}
            </label>
          </div>

          <div className="mt-[19px] flex flex-wrap justify-end gap-2 border-t border-white/[0.08] pt-[14px]">
            <Link
              href={transactionsPath}
              className="inline-flex h-[38px] items-center rounded-[7px] border border-white/[0.12] px-[15px] text-[12px] text-white/75 hover:bg-white/[0.05]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              className="inline-flex h-[38px] items-center rounded-[7px] bg-[#20ad6b] px-[16px] text-[12px] font-semibold hover:bg-[#28c67b]"
            >
              Save Transaction
            </button>
          </div>
        </section>

        <aside className="space-y-[12px]">
          <section className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[15px]">
            <h2 className="text-[14px] font-semibold">Transaction Summary</h2>
            <p className="mt-1 text-[11px] text-white/55">
              Review the effect before saving.
            </p>
            <div className="mt-[18px] flex items-center justify-between border-b border-white/[0.08] pb-[11px] text-[12px]">
              <span className="text-white/60">Transaction type</span>
              <span
                className={
                  kind === "Income" ? "text-[#72d69a]" : "text-[#f1a36b]"
                }
              >
                {kind}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.08] py-[11px] text-[12px]">
              <span className="text-white/60">Amount</span>
              <span className="font-semibold">
                {formatMoney(numericAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.08] py-[11px] text-[12px]">
              <span className="text-white/60">Payment status</span>
              <span>{status}</span>
            </div>
            <div className="flex items-center justify-between pt-[11px] text-[12px]">
              <span className="text-white/60">Cash balance after</span>
              <span
                className={`font-semibold ${projectedBalance < 0 ? "text-[#f28b84]" : "text-[#72d69a]"}`}
              >
                {projectedBalance < 0 ? "−" : ""}
                {formatMoney(projectedBalance)}
              </span>
            </div>
          </section>
          <section className="rounded-[11px] border border-[#b88c39]/20 bg-[#332916]/30 p-[14px]">
            <h2 className="text-[12px] font-semibold text-[#f1c873]">
              Please check the details
            </h2>
            <p className="mt-1 text-[11px] leading-5 text-white/65">
              Make sure the transaction type, amount, and payment status are
              correct. New entries appear in the transactions list after saving.
            </p>
          </section>
        </aside>
      </form>
    </OwnerWorkspacePage>
  );
}
