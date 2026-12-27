"use client";

import { getAccount } from "@/lib/workspace-state";
import { currentDate, useWorkspaceFinance } from "@/lib/workspace-finance";
import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  readTransactions,
  saveTransactions,
  type StoredTransaction,
} from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";

type EntryKind = "Incoming (Credit)" | "Outgoing (Debit)" | "Internal Transfer";
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const field = "block text-[11px] text-white/65";
const input =
  "mt-1 h-[32px] w-full rounded-[7px] border border-white/[.14] bg-[#151818] px-2.5 text-[12px] text-white outline-none focus:border-[#32bd92]";
const baseAmount = (n: number) => Math.round(n / 1.18);
const money = (n: number) => "₹" + n.toLocaleString("en-IN");

export default function AddFinanceTransactionPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const listPath = "/" + encodeURIComponent(orgSlug) + "/finance/transactions";
  const [kind, setKind] = useState<EntryKind>("Incoming (Credit)");
  const { cash, invoices } = useWorkspaceFinance();
  const accounts = cash.accounts.filter((item) => item.status === "Active");
  const [party, setParty] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(currentDate);
  const [account, setAccount] = useState(accounts[0]?.id ?? "");
  const [method, setMethod] = useState("NEFT / RTGS");
  const [bankReference, setBankReference] = useState("");
  const [category, setCategory] = useState("Client Revenue");
  const [invoice, setInvoice] = useState("");
  const [gst, setGst] = useState(false);
  const [notes, setNotes] = useState("");
  const [voucher, setVoucher] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const numericAmount = Number(amount) || 0;
  const base = useMemo(
    () => (gst ? baseAmount(numericAmount) : numericAmount),
    [gst, numericAmount],
  );
  const tax = gst ? numericAmount - base : 0;
  const incoming = kind === "Incoming (Credit)";

  function chooseFile(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setNotice("Choose a file smaller than 10 MB.");
      return;
    }
    if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type)) {
      setNotice("Upload a PDF, JPG, or PNG file.");
      return;
    }
    setVoucher(file);
  }
  async function save(event: FormEvent<HTMLFormElement>, posted: boolean) {
    event.preventDefault();
    if (!party.trim() || !description.trim() || numericAmount <= 0) return;
    const cashAccount = accounts.find((item) => item.id === account);
    if (!cashAccount || !date) { setNotice("Choose an active financial account and a date."); return; }
    const now = Date.now();
    const signed = incoming ? numericAmount : -numericAmount;
    const entry: StoredTransaction = {
      id: now,
      date,
      description: party.trim() + " — " + description.trim(),
      category,
      method,
      amount: signed,
      kind: incoming ? "Income" : "Expense",
      reference: bankReference.trim() || "FIN-" + now.toString().slice(-6),
      status: posted ? "Completed" : "Pending",
      linkedRecord: invoice.split(" — ")[0],
      notes,
      receiptName: voucher?.name,
      counterparty: party.trim(),
      bankReference,
      account: cashAccount.name,
      accountId: cashAccount.id,
      baseAmount: base,
      gstAmount: tax,
      reconciliationStatus: posted ? "Unmatched" : "Pending Verification",
      verifiedBy: posted ? getAccount()?.user.name : undefined,
      verifiedAt: posted ? new Date().toLocaleString("en-IN") : undefined,
      remarks: kind,
    };
    if (!(await saveTransactions([entry, ...readTransactions()]))) return;
    router.push(listPath);
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const button = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    save(event, button?.value !== "unposted");
  };
  const formats = ["PDF, JPG, PNG up to 10MB"];

  return (
    <main className="min-h-full bg-[#0d0f0f] px-3 py-3 text-white sm:px-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/60">
        <p>
          <Link
            href={"/" + encodeURIComponent(orgSlug) + "/finance/dashboard"}
            className="text-emerald-300 hover:text-emerald-200"
          >
            Finance Dashboard
          </Link>
          &nbsp; / &nbsp;
          <Link href={listPath} className="hover:text-white">
            Transactions
          </Link>
          &nbsp; / &nbsp;<span className="text-white">Add Transaction</span>
        </p>
        <select
          aria-label="Date range"
          className="h-[28px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[10px] text-white"
        >
          <option>Last 30 Days</option>
          <option>Last 90 Days</option>
          <option>This Year</option>
        </select>
      </div>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              data-workspace-button="secondary"
              href={listPath}
              className="inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 text-[12px] text-white hover:bg-white/[.07]"
            >
              ←&nbsp; Back to Transactions
            </Link>
            <h1 className="text-[23px] font-bold tracking-[-.025em]">
              Add Transaction
            </h1>
          </div>
          <p className="mt-1 text-[13px] text-white/65">
            Record a new incoming or outgoing financial transaction and link
            supporting bank references.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            data-workspace-button="secondary"
            form="finance-transaction-form"
            type="submit"
            name="action"
            value="unposted"
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 text-[11px] text-white hover:bg-white/[.07]"
          >
            ▧&nbsp; Save as Unposted
          </button>
          <button
            data-workspace-button="primary"
            form="finance-transaction-form"
            type="submit"
            name="action"
            value="post"
            className="h-[32px] rounded-[7px] bg-[#147a5e] px-3 text-[11px] font-medium text-white hover:bg-[#116b52]"
          >
            ✓&nbsp; Record &amp; Post Transaction
          </button>
        </div>
      </header>
      <form
        id="finance-transaction-form"
        onSubmit={submit}
        className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.75fr)_minmax(310px,.9fr)]"
      >
        <section className={panel + " p-4"}>
          <h2 className="text-[14px] font-semibold">
            Transaction Details &amp; Accounting Entry
          </h2>
          <fieldset className="mt-3">
            <legend className={field}>Transaction Type</legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {(
                [
                  "Incoming (Credit)",
                  "Outgoing (Debit)",
                  "Internal Transfer",
                ] as const
              ).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setKind(value)}
                  className={[
                    "h-[32px] rounded-[7px] border px-2.5 text-[11px]",
                    kind === value
                      ? "border-[#2acb98] bg-[#147a5e] text-white"
                      : "border-white/[.14] bg-[#171a1a] text-white hover:bg-white/[.06]",
                  ].join(" ")}
                >
                  {value === "Incoming (Credit)"
                    ? "⊙"
                    : value === "Outgoing (Debit)"
                      ? "⊖"
                      : "⇄"}
                  &nbsp; {value}
                </button>
              ))}
            </div>
          </fieldset>
          <label className={field + " mt-3"}>
            Party / Counterparty
            <input
              required
              value={party}
              onChange={(event) => setParty(event.target.value)}
              className={input}
            />
          </label>
          <label className={field + " mt-2"}>
            Transaction Title / Description
            <input
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className={input}
            />
          </label>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className={field}>
              Amount in INR
              <div className="relative">
                <span className="absolute left-2.5 top-[8px] text-white/55">
                  ₹
                </span>
                <input
                  required
                  min="0.01"
                  step="0.01"
                  type="number"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  className={input + " pl-7"}
                />
              </div>
            </label>
            <label className={field}>
              Transaction Date
              <input
                type="date" value={date}
                onChange={(event) => setDate(event.target.value)}
                className={input}
              />
            </label>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className={field}>
              Financial Account
              <select
                value={account}
                onChange={(event) => setAccount(event.target.value)}
                className={input}
              >
                {accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className={field}>
              Payment Mode
              <select
                value={method}
                onChange={(event) => setMethod(event.target.value)}
                className={input}
              >
                {[
                  "NEFT / RTGS",
                  "IMPS",
                  "UPI",
                  "Corporate Card",
                  "Bank Transfer",
                  "Cash",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className={field}>
              Bank Reference / UTR Number
              <input
                value={bankReference}
                onChange={(event) => setBankReference(event.target.value)}
                className={input}
              />
            </label>
            <label className={field}>
              Category
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={input}
              >
                {[
                  "Client Revenue",
                  "Software & Cloud",
                  "Marketing",
                  "Operations",
                  "Payroll",
                  "Other",
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <label className={field + " mt-2"}>
            Linked Invoice / Receivable
            <select
              value={invoice}
              onChange={(event) => setInvoice(event.target.value)}
              className={input}
            >
              <option value="">No linked invoice</option>
              {invoices.map((item) => <option key={item.id} value={item.id}>{item.id} ? {item.client}</option>)}
            </select>
          </label>
          <label className={field + " mt-2"}>
            GST Treatment
            <input
              readOnly
              value={gst ? "18% GST Included (" + money(tax) + ")" : "No GST"}
              className={input}
            />
          </label>
          <label className="mt-2 flex items-center gap-2 text-[11px] text-white/85">
            <button
              type="button"
              role="switch"
              aria-checked={gst}
              onClick={() => setGst((value) => !value)}
              className={
                "relative h-[20px] w-[36px] rounded-full " +
                (gst ? "bg-[#2cc895]" : "bg-white/20")
              }
            >
              <span
                className={
                  "absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white " +
                  (gst ? "left-[19px]" : "left-[3px]")
                }
              />
            </button>
            GST included at 18%
          </label>
          <label className={field + " mt-2"}>
            Reconciliation Notes
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-1 w-full rounded-[7px] border border-white/[.14] bg-[#151818] px-2.5 py-2 text-[12px] text-white outline-none focus:border-[#32bd92]"
            />
          </label>
        </section>
        <aside className="grid gap-3">
          <section className={panel + " p-4"}>
            <h2 className="text-[14px] font-semibold">
              Supporting Voucher &amp; Bank Proof
            </h2>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              onChange={(event) => chooseFile(event.target.files?.[0])}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="mt-3 flex min-h-[150px] w-full flex-col items-center justify-center rounded-[8px] border border-dashed border-white/25 bg-white/[.015] p-4 text-center hover:border-emerald-400/50 hover:bg-emerald-500/[.04]"
            >
              <span className="text-[27px] text-white/60">⇧</span>
              <span className="mt-1 text-[12px]">
                {voucher
                  ? voucher.name
                  : "Drag & drop bank advice, UTR slip, or receipt"}
              </span>
              <span className="mt-1 text-[10px] text-white/50">
                {voucher
                  ? (voucher.size / 1024).toFixed(0) + " KB · Click to replace"
                  : formats[0]}
              </span>
              {!voucher && (
                <span data-workspace-button="secondary" className="mt-3 rounded-[6px] border border-white/[.14] px-3 py-1.5">
                  Browse Files
                </span>
              )}
            </button>
          </section>
          <section className={panel + " p-4"}>
            <h2 className="text-[14px] font-semibold">
              Ledger Impact &amp; Posting Summary
            </h2>
            <dl className="mt-3 space-y-2 text-[11px]">
              {[
                ["Entry Type", kind],
                [
                  "Financial Account",
                  account
                    .replace(" Bank Account", "")
                    .replace("Current Account", "Current"),
                ],
                ["Base Amount", money(base)],
                ["GST Component", money(tax)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt className="text-white/55">{label}</dt>
                  <dd className="text-right">
                    {label === "Entry Type" ? (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-1 text-[10px] text-emerald-300">
                        {value}
                      </span>
                    ) : (
                      value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-2 border-t border-white/[.12] pt-2">
              <div className="flex justify-between text-[12px]">
                <span className="text-white/60">Net Cash Impact</span>
                <strong
                  className={incoming ? "text-emerald-300" : "text-rose-300"}
                >
                  {incoming ? "+" : "−"}
                  {money(numericAmount)}
                </strong>
              </div>
              <div className="mt-2 flex justify-between text-[11px]">
                <span className="text-white/55">Verification Status</span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">
                  Verified &amp; Matched
                </span>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Link
                data-workspace-button="secondary"
                href={listPath}
                className="inline-flex h-[30px] items-center rounded-[7px] border border-white/[.14] px-3 text-[11px] hover:bg-white/[.06]"
              >
                Cancel
              </Link>
              <button
                data-workspace-button="primary"
                type="submit"
                name="action"
                value="post"
                className="h-[30px] rounded-[7px] bg-[#147a5e] px-3 text-[11px] font-medium text-white hover:bg-[#116b52]"
              >
                Record &amp; Post Transaction
              </button>
            </div>
          </section>
        </aside>
      </form>
      {notice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg border border-amber-400/25 bg-[#332818] px-4 py-3 text-sm text-amber-100 shadow-lg"
        >
          {notice}
        </div>
      )}
    </main>
  );
}
