"use client";

import { transferFunds } from "@/lib/workspace-state";
import { currentDate, useWorkspaceFinance } from "@/lib/workspace-finance";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";
const field =
  "mt-1.5 h-[38px] w-full rounded-lg border border-white/[.13] bg-[#141718] px-3 text-[13px] text-white outline-none transition focus:border-[#31c99b]";
const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

function TransferIcon({ type }: { type: "bank" | "calendar" | "arrows" }) {
  const path =
    type === "bank"
      ? "m3 9 9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M2 18h20"
      : type === "calendar"
        ? "M7 3v4m10-4v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z"
        : "M4 7h15m0 0-4-4m4 4-4 4M20 17H5m0 0 4 4m-4-4 4-4";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export default function FinanceTransferFundsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}/finance/accounts`;
  const { cash: { accounts, movements } } = useWorkspaceFinance();
  const ready = true;
  const [fromId, setFromId] = useState(() => new URLSearchParams(window.location.search).get("from") || accounts.find((row) => row.status === "Active")?.id || "");
  const [toId, setToId] = useState(() => accounts.filter((row) => row.status === "Active")[1]?.id || "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(currentDate);
  const [rail, setRail] = useState("RTGS / NEFT Instant Internal Transfer");
  const [reference, setReference] = useState("");
  const [purpose, setPurpose] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");


  const source = accounts.find((account) => account.id === fromId);
  const destination = accounts.find((account) => account.id === toId);
  const amountValue = Number(amount.replaceAll(",", "")) || 0;
  const sourceAfter = (source?.balance ?? 0) - amountValue;
  const destinationAfter = (destination?.balance ?? 0) + amountValue;
  const isScheduled = date > currentDate();
  const eligibleAccounts = useMemo(
    () => accounts.filter((account) => account.status === "Active"),
    [accounts],
  );

  function sourceAccountChange(value: string) {
    setFromId(value);
    if (value === toId)
      setToId(
        eligibleAccounts.find((account) => account.id !== value)?.id || "",
      );
  }

  function choosePercent(percent: number) {
    setAmount(String(Math.floor((source?.balance ?? 0) * percent)));
  }

  function validate() {
    if (!source || !destination || source.id === destination.id)
      return "Select different source and destination accounts.";
    if (source.status !== "Active" || destination.status !== "Active")
      return "Transfers require active accounts. Fixed deposits and locked accounts cannot be selected.";
    if (!Number.isFinite(amountValue) || amountValue <= 0)
      return "Enter a transfer amount greater than zero.";
    if (amountValue > source.balance)
      return "The source account does not have enough available balance.";
    if (!date) return "Select a transfer date.";
    return "";
  }

  async function saveScheduled() {
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    if (!isScheduled) { setError("Choose a future date to schedule this transfer."); return; }
    if (!(await transferFunds({ id: reference.trim() || "TRF-" + crypto.randomUUID().slice(0, 12), fromId, toId, amount: amountValue, date, purpose, rail, notes, schedule: true }))) return;
    setNotice("Transfer saved and scheduled.");
    setError("");
  }

  async function executeTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    if (isScheduled) {
      setError(
        "This transfer date is in the future. Use Save as Scheduled to queue it.",
      );
      return;
    }
    if (!(await transferFunds({ id: reference.trim() || "TRF-" + crypto.randomUUID().slice(0, 12), fromId, toId, amount: amountValue, date, purpose, rail, notes }))) return;
    setError("");
    router.push(base);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
      <div className="mb-4 flex items-center gap-2 text-[12px] text-white/55">
        <span>Finance Dashboard</span>
        <span>/</span>
        <Link href={base} className="hover:text-white">
          Accounts &amp; Cash
        </Link>
        <span>/</span>
        <span className="text-white/85">Transfer Funds</span>
      </div>
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <Link
            data-workspace-button="secondary"
            href={base}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[.15] bg-white/[.04] px-3 text-[13px] text-white hover:bg-white/[.09]"
          >
            <span aria-hidden="true">←</span>Back to Accounts
          </Link>
          <div>
            <h1 className="text-[23px] font-bold tracking-tight">
              Transfer Funds
            </h1>
            <p className="mt-0.5 text-[13px] text-white/60">
              Move liquidity between internal bank accounts, petty cash wallets,
              and corporate reserves.
            </p>
          </div>
        </div>
        <button
          data-workspace-button="secondary"
          type="button"
          onClick={saveScheduled}
          className="h-9 self-start rounded-lg border border-white/[.15] bg-[#171a1b] px-3 text-[13px] text-white hover:bg-white/[.07] sm:self-auto"
        >
          Save as Scheduled
        </button>
      </div>
      {notice && (
        <div
          role="status"
          className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200"
        >
          {notice}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-200"
        >
          {error}
        </p>
      )}
      <form
        id="transfer-funds-form"
        onSubmit={executeTransfer}
        className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(360px,1.1fr)]"
      >
        <section className={`${panel} p-4 sm:p-[17px]`}>
          <h2 className="text-[16px] font-semibold">
            Internal Fund Transfer Details
          </h2>
          <p className="mt-1 text-[12px] text-white/55">
            Configure source, destination, and amount for internal liquidity
            movement
          </p>
          <label className="mt-4 block text-[13px] font-medium">
            From Account (Source)
            <span className="relative mt-1.5 block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300">
                <TransferIcon type="bank" />
              </span>
              <select
                value={fromId}
                onChange={(event) => sourceAccountChange(event.target.value)}
                className={`${field} pl-9`}
              >
                <option value="" disabled>
                  Select source account
                </option>
                {eligibleAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}{" "}
                    {account.lastFour ? `•••• ${account.lastFour}` : ""} —
                    Available: {money(account.balance)}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <label className="mt-4 block text-[13px] font-medium">
            To Account (Destination)
            <span className="relative mt-1.5 block">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-300">
                <TransferIcon type="bank" />
              </span>
              <select
                value={toId}
                onChange={(event) => setToId(event.target.value)}
                className={`${field} pl-9`}
              >
                <option value="" disabled>
                  Select destination account
                </option>
                {eligibleAccounts
                  .filter((account) => account.id !== fromId)
                  .map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}{" "}
                      {account.lastFour ? `•••• ${account.lastFour}` : ""} —
                      Balance: {money(account.balance)}
                    </option>
                  ))}
              </select>
            </span>
          </label>
          <label className="mt-4 block text-[13px] font-medium">
            Transfer Amount (INR)
            <span className="relative mt-1.5 block">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/60">
                ₹
              </span>
              <input
                inputMode="numeric"
                value={amount ? Number(amount).toLocaleString("en-IN") : ""}
                onChange={(event) =>
                  setAmount(event.target.value.replace(/\D/g, ""))
                }
                className={`${field} h-[42px] pl-8 pr-14 text-[17px] font-semibold`}
                placeholder="0"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-white/45">
                INR
              </span>
            </span>
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[0.25, 0.5].map((percent) => (
              <button
                data-workspace-button="secondary"
                type="button"
                key={percent}
                onClick={() => choosePercent(percent)}
                className="rounded-full border border-white/[.14] px-2.5 py-1 text-[10px] text-white/75 hover:bg-white/[.08]"
              >
                {percent * 100}% ({money((source?.balance ?? 0) * percent)})
              </button>
            ))}
            <button
              data-workspace-button="primary"
              type="button"
              onClick={() => setAmount("")}
              className="rounded-full border border-emerald-400/40 bg-emerald-500 px-2.5 py-1 text-[10px] font-semibold text-white"
            >
              Custom
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-[13px] font-medium">
              Transfer Date
              <span className="relative mt-1.5 block">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/55">
                  <TransferIcon type="calendar" />
                </span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className={`${field} pl-9`}
                />
              </span>
            </label>
            <label className="block text-[13px] font-medium">
              Payment Rail / Mode
              <select
                value={rail}
                onChange={(event) => setRail(event.target.value)}
                className={field}
              >
                {[
                  "RTGS / NEFT Instant Internal Transfer",
                  "IMPS Internal Transfer",
                  "Book Transfer",
                  "Petty Cash Replenishment",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="block text-[13px] font-medium">
              Reference / Voucher Number
              <input
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                className={field}
              />
            </label>
            <label className="block text-[13px] font-medium">
              Transfer Purpose / Category
              <select
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
                className={field}
              >
                {[
                  "Operational Liquidity Rebalancing",
                  "Petty Cash Replenishment",
                  "Reserve Funding",
                  "Vendor Payment Funding",
                  "Other",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 block text-[13px] font-medium">
            Internal Audit Notes
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-1.5 w-full resize-y rounded-lg border border-white/[.13] bg-[#141718] px-3 py-2 text-[13px] text-white outline-none focus:border-[#31c99b]"
              placeholder="Add purpose or audit context"
            />
          </label>
        </section>
        <div className="space-y-3">
          <section className={`${panel} p-4`}>
            <h2 className="text-[16px] font-semibold">
              Transfer Summary &amp; Balance Impact
            </h2>
            <div className="mt-3 space-y-2.5">
              {[
                { label: "Source", account: source, after: sourceAfter },
                {
                  label: "Destination",
                  account: destination,
                  after: destinationAfter,
                },
              ].map((entry) => (
                <article
                  key={entry.label}
                  className="rounded-lg border border-white/[.11] bg-white/[.035] p-3"
                >
                  <p className="text-[12px] font-medium">
                    {entry.label}: {entry.account?.name ?? "Select account"}{" "}
                    {entry.account?.lastFour
                      ? `•••• ${entry.account.lastFour}`
                      : ""}
                  </p>
                  <div className="mt-2 flex justify-between text-[12px] text-white/55">
                    <span>Current Balance</span>
                    <span className="text-white/90">
                      {money(entry.account?.balance ?? 0)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-[12px] text-white/55">
                    <span>Post-Transfer Balance</span>
                    <span
                      className={
                        entry.label === "Source" && entry.after < 0
                          ? "text-red-300"
                          : entry.label === "Destination"
                            ? "text-emerald-300"
                            : "text-white/90"
                      }
                    >
                      {money(entry.after)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
            <dl className="mt-3 space-y-2 border-b border-white/[.1] pb-3 text-[12px]">
              <div className="flex justify-between">
                <dt className="text-white/55">Transfer Fee</dt>
                <dd>₹0 (Zero internal fee)</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-white/55">Status</dt>
                <dd>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] ${isScheduled ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}
                  >
                    {isScheduled
                      ? "Scheduled Execution"
                      : "Immediate Execution"}
                  </span>
                </dd>
              </div>
            </dl>
            <div className="mt-3 flex justify-between text-[13px] font-semibold">
              <span>Total Transfer</span>
              <span>{money(amountValue)}</span>
            </div>
          </section>
          <section className={`${panel} p-4`}>
            <h2 className="text-[16px] font-semibold">
              Recent Internal Transfers
            </h2>
            <div className="mt-2 divide-y divide-white/[.1]">
              {movements
                .filter((item) => item.kind === "Bank Transfers")
                .slice(0, 3)
                .map((movement) => (
                  <div
                    key={movement.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12px]">
                        {movement.id} · {movement.description}
                      </p>
                      <p className="mt-0.5 text-[10px] text-white/50">
                        {movement.date}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[12px] font-medium">
                        {money(Math.abs(movement.amount))}
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">
                        {movement.status}
                      </span>
                    </div>
                  </div>
                ))}
            </div>
          </section>
          <div className="flex justify-end gap-2">
            <Link
              data-workspace-button="secondary"
              href={base}
              className="inline-flex h-9 items-center rounded-lg border border-white/[.15] px-4 text-[13px] text-white hover:bg-white/[.06]"
            >
              Cancel
            </Link>
            <button
              data-workspace-button="primary"
              type="submit"
              disabled={!ready}
              className="h-9 rounded-lg bg-[#27c797] px-4 text-[13px] font-semibold text-white hover:brightness-110 disabled:opacity-60"
            >
              Execute Transfer
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
