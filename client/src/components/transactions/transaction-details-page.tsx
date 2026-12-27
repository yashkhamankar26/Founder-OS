"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { DashboardIcon } from "@/app/(workspace)/[orgSlug]/admin/admin-shell";
import {
  readTransactions,
  subscribeToTransactions,
  type StoredTransaction,
} from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";

const money = (value: number) =>
  `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const emptyTransactions: StoredTransaction[] = [];

function DetailRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className="grid grid-cols-[minmax(125px,.72fr)_minmax(0,1.9fr)] gap-3 border-b border-white/[.1] py-[7px] last:border-0">
      <dt className="text-[13px] text-white/60">{label}</dt>
      <dd
        className={`min-w-0 break-words text-[13px] ${emphasis ? "font-semibold text-[#50c998]" : "text-white/90"}`}
      >
        {value}
      </dd>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  detail,
  color,
  icon,
}: {
  title: string;
  value: string;
  detail: string;
  color: string;
  icon: "receipt" | "transactions" | "alertTriangle" | "invoices";
}) {
  return (
    <div className={`rounded-[11px] border p-3.5 ${color}`}>
      <div className="flex items-center justify-between gap-2 text-[13px] text-white/65">
        <span>{title}</span>
        <span className="grid h-8 w-8 place-items-center rounded-md bg-white/10">
          <DashboardIcon name={icon} className="h-[17px] w-[17px]" />
        </span>
      </div>
      <strong className="mt-1 block text-[23px] font-bold leading-tight">
        {value}
      </strong>
      <p className="mt-0.5 text-[12px] text-white/60">{detail}</p>
    </div>
  );
}

export default function TransactionDetailsPage({
  transactionId,
  backHref,
}: {
  transactionId: string;
  backHref?: string;
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [exportOpen, setExportOpen] = useState(false);
  const transactions = useSyncExternalStore(subscribeToTransactions, readTransactions, () => emptyTransactions);
  const transaction = transactions.find((item) => String(item.id) === transactionId || item.reference === transactionId);
  const listPath = backHref ?? `/${encodeURIComponent(orgSlug)}/admin/transactions`;
  if (!transaction)
    return (
      <div className="px-4 py-8 text-white">
        <p className="text-xs text-white/50">
          Dashboard&nbsp; / &nbsp;Transactions
        </p>
        <h1 className="mt-4 text-2xl font-semibold">Transaction not found</h1>
        <p className="mt-1 text-sm text-white/60">
          No transaction record exists for {transactionId}.
        </p>
        <Link
          data-workspace-button="secondary"
          href={listPath}
          className="mt-5 inline-flex rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]"
        >
          ← Back to Transactions
        </Link>
      </div>
    );

  const record = transaction;
  const transactionRef = transaction.reference ?? `TXN-${transaction.id}`;
  const isIncoming = transaction.kind === "Income";
  const amount = Math.abs(transaction.amount);
  const baseAmount = transaction.baseAmount ?? Math.round(amount / 1.18);
  const gstAmount = transaction.gstAmount ?? amount - baseAmount;
  const linkedRecord = transaction.linkedRecord;
  const verificationLabel =
    transaction.status === "Completed" ? "Verified" : transaction.status;
  const tone =
    transaction.status === "Completed"
      ? "border-emerald-400/25 bg-emerald-500/15 text-[#54c99b]"
      : transaction.status === "Pending"
        ? "border-amber-400/25 bg-amber-500/15 text-[#f0bd59]"
        : "border-rose-400/25 bg-rose-500/15 text-[#e7837e]";

  function exportRecord() {
    const json = JSON.stringify(record, null, 2);
    const file = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${transactionRef}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const rows = [
      [
        "Transaction ID",
        "Date",
        "Description",
        "Category",
        "Payment Method",
        "Amount",
        "Status",
      ],
      [
        transactionRef,
        record.date,
        record.description,
        record.category,
        record.method,
        `${isIncoming ? "+" : "-"}${amount}`,
        record.status,
      ],
    ];
    const csv = rows
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${transactionRef}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
      <div className="mb-3 text-[12px] text-white/55">
        Dashboard&nbsp; / &nbsp;
        <Link href={listPath} className="hover:text-white">
          Transactions
        </Link>
        &nbsp; / &nbsp;
        <span className="font-semibold text-white">#{transactionRef}</span>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          data-workspace-button="secondary"
          href={listPath}
          className="inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
        >
          ← <span>Back to Transactions</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
          >
            <DashboardIcon name="receipt" className="h-4 w-4" />
            Download Receipt (PDF)
          </button>
          <div className="relative">
            <button
              data-workspace-button="secondary"
              type="button"
              aria-expanded={exportOpen}
              onClick={() => setExportOpen((open) => !open)}
              className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
            >
              <DashboardIcon name="receipt" className="h-4 w-4" />
              Export JSON/CSV
            </button>
            {exportOpen && (
              <div className="absolute right-0 top-[calc(100%+6px)] z-20 min-w-32 rounded-lg border border-white/15 bg-[#1b1d1d] p-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    exportRecord();
                    setExportOpen(false);
                  }}
                  className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-white/[.08]"
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportCsv();
                    setExportOpen(false);
                  }}
                  className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-white/[.08]"
                >
                  Export CSV
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <header className="mb-4">
        <h1 className="flex flex-wrap items-center gap-2 text-[26px] font-bold tracking-[-.025em]">
          Transaction #{transactionRef}
          <span
            className={`rounded-full border px-2 py-1 text-[11px] font-medium ${tone}`}
          >
            ● {verificationLabel}
          </span>
          <span
            className={`rounded-full border border-blue-400/20 bg-blue-500/15 px-2 py-1 text-[11px] font-medium text-blue-300`}
          >
            {isIncoming ? "Incoming" : "Outgoing"}
          </span>
        </h1>
        <p className="mt-0.5 text-[15px] text-white/60">
          Recorded on {transaction.date} · {transaction.description}
        </p>
      </header>
      <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <SummaryCard
          title="Transaction Amount"
          value={`${isIncoming ? "+" : "−"}${money(amount)}`}
          detail={isIncoming ? "Full settlement received" : "Payment recorded"}
          color="border-[#318a6c] bg-gradient-to-br from-[#123b31] to-[#142d29] text-[#41c995]"
          icon="transactions"
        />
        <SummaryCard
          title="Transaction Type"
          value={isIncoming ? "Incoming" : "Outgoing"}
          detail={`${isIncoming ? "Credit" : "Debit"} · ${transaction.method}`}
          color="border-[#3d6f9f] bg-gradient-to-br from-[#142a40] to-[#172536] text-[#65aff2]"
          icon="transactions"
        />
        <SummaryCard
          title="Reconciliation Status"
          value={
            transaction.reconciliationStatus ??
            (transaction.status === "Completed" ? "Matched" : "Awaiting review")
          }
          detail={
            transaction.status === "Completed"
              ? "Auto-matched with bank feed"
              : "Requires finance verification"
          }
          color="border-[#79529a] bg-gradient-to-br from-[#30213c] to-[#251d2e] text-[#c18ce9]"
          icon="alertTriangle"
        />
        <SummaryCard
          title="Linked Record"
          value={linkedRecord ? `#${linkedRecord}` : "No link"}
          detail={
            linkedRecord
              ? (transaction.counterparty ?? transaction.description)
              : "No invoice or expense linked"
          }
          color="border-[#96712a] bg-gradient-to-br from-[#423311] to-[#30270f] text-[#edb94e]"
          icon="invoices"
        />
      </div>
      <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.65fr)_minmax(310px,.95fr)]">
        <section className="rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] p-4 shadow-[0_5px_18px_rgba(0,0,0,.14)] sm:p-[17px]">
          <h2 className="mb-2 text-[16px] font-semibold">
            Transaction Details &amp; Payment Metadata
          </h2>
          <dl>
            <DetailRow label="Reference Number" value={transactionRef} />
            <DetailRow
              label="Bank UTR / RRN"
              value={
                transaction.bankReference ??
                transaction.reference ??
                "Not supplied"
              }
            />
            <DetailRow label="Payment Method" value={transaction.method} />
            <DetailRow
              label="Counterparty"
              value={transaction.counterparty ?? transaction.description}
            />
            <DetailRow label="Category" value={transaction.category} />
            <DetailRow
              label="Account"
              value={transaction.account ?? "Operating account ·••• 4821"}
            />
            <DetailRow label="Base Amount" value={money(baseAmount)} />
            <DetailRow label="GST Component (18%)" value={money(gstAmount)} />
            <DetailRow
              label="Total Settled Amount"
              value={money(amount)}
              emphasis
            />
            <DetailRow
              label="Remarks"
              value={
                transaction.remarks ??
                transaction.notes ??
                "No additional remarks"
              }
            />
          </dl>
        </section>
        <div className="grid gap-[10px]">
          <section className="rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] p-4 shadow-[0_5px_18px_rgba(0,0,0,.14)]">
            <h2 className="mb-2 text-[16px] font-semibold">
              Linked Invoice &amp; Supporting Proof
            </h2>
            {linkedRecord ? (
              <div className="rounded-[9px] border border-white/[.12] bg-white/[.035] p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-semibold">
                      Invoice #{linkedRecord}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/55">
                      {transaction.counterparty ?? transaction.description} ·{" "}
                      {money(amount)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-1 text-[10px] ${tone}`}
                  >
                    {transaction.status === "Completed"
                      ? "Paid"
                      : verificationLabel}
                  </span>
                </div>
                <Link
                  data-workspace-button="secondary"
                  href={`/${encodeURIComponent(orgSlug)}/owner/invoices/${encodeURIComponent(linkedRecord)}`}
                  className="mt-2 flex h-[30px] items-center justify-center gap-2 rounded-md border border-white/[.12] bg-black/20 text-[12px] hover:bg-white/[.07]"
                >
                  ↗ View Linked Invoice
                </Link>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-white/[.12] p-4 text-center text-sm text-white/50">
                No linked invoice or supporting proof is attached.
              </p>
            )}
            {transaction.receiptName && (
              <button
                type="button"
                onClick={() => window.print()}
                className="mt-3 flex w-full items-center justify-between rounded-md px-1 py-1.5 text-left hover:bg-white/[.04]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <DashboardIcon
                    name="receipt"
                    className="h-5 w-5 shrink-0 text-white/60"
                  />
                  <span className="min-w-0">
                    <strong className="block truncate text-[12px] font-medium">
                      {transaction.receiptName}
                    </strong>
                    <small className="text-[11px] text-white/50">
                      Transaction supporting document
                    </small>
                  </span>
                </span>
                <DashboardIcon
                  name="receipt"
                  className="h-4 w-4 text-white/50"
                />
              </button>
            )}
          </section>
          <section className="rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] p-4 shadow-[0_5px_18px_rgba(0,0,0,.14)]">
            <h2 className="mb-3 text-[16px] font-semibold">
              Audit &amp; Verification Trail
            </h2>
            <ol className="space-y-3">
              {[
                {
                  title:
                    transaction.status === "Completed"
                      ? `Verified & reconciled${transaction.verifiedBy ? ` by ${transaction.verifiedBy}` : ""}`
                      : `Transaction ${transaction.status.toLowerCase()}`,
                  time: transaction.verifiedAt ?? transaction.date,
                  tone:
                    transaction.status === "Completed"
                      ? "bg-[#38c99b]"
                      : "bg-[#e4b54b]",
                },
                {
                  title:
                    transaction.status === "Completed"
                      ? `Bank credit webhook matched${transaction.bankReference ? ` (UTR ${transaction.bankReference})` : ""}`
                      : "Awaiting bank verification",
                  time: transaction.date,
                  tone: "bg-[#479be2]",
                },
                {
                  title: "Transaction recorded in Founder OS",
                  time: transaction.date,
                  tone: "bg-[#646b76]",
                },
              ].map((event, index) => (
                <li
                  key={`${event.title}-${index}`}
                  className="relative flex gap-3 text-[12px] before:absolute before:bottom-[-12px] before:left-[5px] before:top-[14px] before:w-px before:bg-white/20 last:before:hidden"
                >
                  <span
                    className={`relative z-10 mt-1 h-[11px] w-[11px] shrink-0 rounded-full ${event.tone}`}
                  />
                  <span>
                    <strong className="font-medium text-white/90">
                      {event.title}
                    </strong>
                    <small className="mt-0.5 block text-white/50">
                      {event.time}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
