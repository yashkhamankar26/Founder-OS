"use client";

import { readWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { reportingDate } from "@/lib/reporting-dates";

type AccountKind =
  | "Bank Account"
  | "Petty Cash"
  | "Digital Wallet"
  | "Fixed Deposit";
type Account = {
  id: string;
  name: string;
  kind: "Bank" | "Petty Cash" | "Wallet" | "Fixed Deposit";
  lastFour: string;
  balance: number;
  openingBalanceDate?: string;
  balanceUpdatedAt?: string;
  status: "Active" | "Locked";
  institution: string;
  accountNumber?: string;
  bankName?: string;
  accountType?: string;
  ifsc?: string;
  branch?: string;
  description?: string;
  operating?: boolean;
};
type Store = { accounts?: Account[]; movements?: unknown[] };
const storageKey = "founder-os-finance-cash-accounts";
const choices: {
  type: AccountKind;
  subtitle: string;
  icon: string;
  color: string;
}[] = [
  {
    type: "Bank Account",
    subtitle: "Current, Savings or OD account with a bank",
    icon: "bank",
    color: "green",
  },
  {
    type: "Petty Cash",
    subtitle: "Office or department cash balance",
    icon: "wallet",
    color: "purple",
  },
  {
    type: "Digital Wallet",
    subtitle: "UPI, wallets (PhonePe, Paytm, etc.)",
    icon: "wallet",
    color: "blue",
  },
  {
    type: "Fixed Deposit",
    subtitle: "Fixed deposits, reserves and other investments",
    icon: "shield",
    color: "amber",
  },
];
const field =
  "mt-1.5 h-10 w-full rounded-lg border border-white/[.14] bg-[#202326] px-3 text-[14px] text-white outline-none placeholder:text-white/45 focus:border-[#31c99b] focus:ring-1 focus:ring-[#31c99b]/20";
const panel =
  "rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1c,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";

function Glyph({
  name,
  className = "h-5 w-5",
}: {
  name:
    | "bank"
    | "wallet"
    | "shield"
    | "check"
    | "ledger"
    | "clock"
    | "cash"
    | "home"
    | "back";
  className?: string;
}) {
  const paths = {
    bank: (
      <>
        <path d="m3 9 9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M2 18h20" />
        <path d="M12 3v2" />
      </>
    ),
    wallet: (
      <>
        <path d="M4 6.5h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h13" />
        <path d="M16 13h5m-5 0a2 2 0 1 0 0 .01" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    check: (
      <>
        <path d="m5 12 4 4L19 6" />
      </>
    ),
    ledger: (
      <>
        <path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    cash: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="12" cy="12" r="3" />
        <path d="M7 9h.01M17 15h.01" />
      </>
    ),
    home: (
      <>
        <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z" />
      </>
    ),
    back: (
      <>
        <path d="M19 12H5m0 0 6-6m-6 6 6 6" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function FinanceAddAccountPage({ fromSettings = false }: { fromSettings?: boolean }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const backUrl = `/${encodeURIComponent(orgSlug)}${fromSettings ? "/owner/settings" : "/finance/accounts"}`;
  const [kind, setKind] = useState<AccountKind>("Bank Account");
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountType, setAccountType] = useState("Current Account");
  const [ifsc, setIfsc] = useState("");
  const [branch, setBranch] = useState("");
  const [balance, setBalance] = useState("0");
  const [openingDate, setOpeningDate] = useState(reportingDate);
  const [description, setDescription] = useState("");
  const [operating, setOperating] = useState(true);
  const [error, setError] = useState("");
  const selected = choices.find((choice) => choice.type === kind)!;
  const openingValue = Number(balance.replaceAll(",", ""));
  const summarySubtitle = useMemo(
    () =>
      kind === "Bank Account"
        ? accountType
        : kind === "Petty Cash"
          ? "Office cash balance"
          : kind === "Digital Wallet"
            ? "Digital payment wallet"
            : "Reserve investment",
    [kind, accountType],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const needsBankFields = kind === "Bank Account";
    if (
      !name.trim() ||
      !institution.trim() ||
      !Number.isFinite(openingValue) ||
      openingValue < 0 ||
      !openingDate || openingDate > reportingDate() ||
      (needsBankFields && (!accountNumber.trim() || !ifsc.trim()))
    ) {
      setError(
        needsBankFields
          ? "Complete all required account and bank details."
          : "Enter an account name, provider, and valid opening balance.",
      );
      return;
    }
    let store: Store = {};
    try {
      store = JSON.parse(
        readWorkspaceStorage(storageKey) || "{}",
      ) as Store;
    } catch {
      store = {};
    }
    const existing = store.accounts || [];
    const mappedKind: Account["kind"] =
      kind === "Bank Account"
        ? "Bank"
        : kind === "Digital Wallet"
          ? "Wallet"
          : kind === "Petty Cash"
            ? "Petty Cash"
            : "Fixed Deposit";
    const account: Account = {
      id: `ACC-${String(Date.now()).slice(-6)}`,
      name: name.trim(),
      kind: mappedKind,
      lastFour: accountNumber.replace(/\D/g, "").slice(-4),
      balance: openingValue,
      openingBalanceDate: openingDate,
      balanceUpdatedAt: new Date().toISOString(),
      status: kind === "Fixed Deposit" ? "Locked" : "Active",
      institution: institution.trim(),
      accountNumber: accountNumber.trim(),
      bankName: institution.trim(),
      accountType: kind === "Bank Account" ? accountType : undefined,
      ifsc: ifsc.trim().toUpperCase(),
      branch: branch.trim(),
      description: description.trim(),
      operating,
    };
    if (!(await saveWorkspaceStorage(
      storageKey,
      JSON.stringify({ ...store, accounts: [...existing, account] }),
    ))) return;
    router.push(backUrl);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
      <div className="mb-5 flex items-center gap-4">
        <Link
          data-workspace-button="secondary"
          href={backUrl}
          aria-label={fromSettings ? "Back to Settings" : "Back to Accounts & Cash"}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#191c1e] text-white hover:bg-white/[.08]"
        >
          <Glyph name="back" className="h-6 w-6" />
        </Link>
        <div>
          <h1 className="text-[24px] font-bold tracking-tight sm:text-[27px]">
            Add Account
          </h1>
          <p className="mt-0.5 text-[14px] text-white/70">
            Add a new bank account, cash account, digital wallet, or fixed
            deposit to track in your finances.
          </p>
        </div>
      </div>
      <section className={`${panel} mb-3 p-3 sm:p-4`}>
        <label className="block max-w-xs text-sm">Opening balance effective date<input type="date" className="ml-2 rounded border border-white/15 bg-[#151818] p-2" value={openingDate} max={reportingDate()} required onChange={(event) => setOpeningDate(event.target.value)} /></label>
      </section>
      <section className={`${panel} p-3 sm:p-4`}>
        <h2 className="text-[18px] font-semibold">Select Account Type</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {choices.map((choice) => {
            const active = choice.type === kind;
            const tone =
              choice.color === "green"
                ? "emerald"
                : choice.color === "purple"
                  ? "purple"
                  : choice.color === "blue"
                    ? "blue"
                    : "amber";
            return (
              <button
                key={choice.type}
                type="button"
                onClick={() => setKind(choice.type)}
                aria-pressed={active}
                className={`relative min-h-[144px] rounded-xl border p-4 text-left transition ${active ? "border-emerald-400 bg-emerald-500/[.12] ring-1 ring-emerald-400/70" : "border-white/[.12] bg-[#151819] hover:border-white/25 hover:bg-white/[.035]"}`}
              >
                <span
                  className={`mb-2.5 grid h-11 w-11 place-items-center rounded-xl ${tone === "emerald" ? "bg-emerald-500/15 text-emerald-300" : tone === "purple" ? "bg-purple-500/15 text-purple-300" : tone === "blue" ? "bg-blue-500/15 text-blue-300" : "bg-amber-500/15 text-amber-300"}`}
                >
                  <Glyph
                    name={choice.icon as "bank" | "wallet" | "shield"}
                    className="h-7 w-7"
                  />
                </span>
                <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full border border-white/50">
                  {active && (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400 text-[#08231b]">
                      <Glyph name="check" className="h-4 w-4" />
                    </span>
                  )}
                </span>
                <strong className="block text-[16px] font-semibold">
                  {choice.type}
                </strong>
                <span className="mt-1 block max-w-[190px] text-[13px] leading-5 text-white/70">
                  {choice.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-200"
        >
          {error}
        </p>
      )}
      <form
        onSubmit={submit}
        className="mt-4 grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,.9fr)]"
      >
        <section className={`${panel} p-4 sm:p-[18px]`}>
          <h2 className="text-[19px] font-semibold">Account Details</h2>
          <p className="mt-0.5 text-[13px] text-white/65">
            Enter the details of the account you want to add.
          </p>
          <div className="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <label className="text-[13px] font-medium sm:col-span-1">
              Account Name <b className="text-red-400">*</b>
              <input
                autoFocus
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={field}
                placeholder={
                  kind === "Bank Account"
                    ? "e.g. HDFC Current Account"
                    : kind === "Petty Cash"
                      ? "e.g. Mumbai Office Petty Cash"
                      : kind === "Digital Wallet"
                        ? "e.g. PhonePe Business Wallet"
                        : "e.g. SBI Corporate Reserve FD"
                }
              />
            </label>
            <label className="text-[13px] font-medium">
              {kind === "Bank Account"
                ? "Bank Name"
                : kind === "Petty Cash"
                  ? "Office / Department"
                  : kind === "Digital Wallet"
                    ? "Wallet Provider"
                    : "Institution"}{" "}
              <b className="text-red-400">*</b>
              <select
                value={institution}
                onChange={(event) => setInstitution(event.target.value)}
                className={field}
              >
                <option value="">
                  Select {kind === "Bank Account" ? "Bank" : "Provider"}
                </option>
                {(kind === "Bank Account"
                  ? [
                      "HDFC Bank",
                      "ICICI Bank",
                      "State Bank of India",
                      "Axis Bank",
                      "Kotak Mahindra Bank",
                      "Other",
                    ]
                  : kind === "Petty Cash"
                    ? [
                        "Head Office",
                        "Finance Department",
                        "Operations Department",
                        "Other",
                      ]
                    : kind === "Digital Wallet"
                      ? [
                          "PhonePe",
                          "Paytm",
                          "Amazon Pay",
                          "Google Pay",
                          "Other",
                        ]
                      : [
                          "HDFC Bank",
                          "ICICI Bank",
                          "State Bank of India",
                          "Other",
                        ]
                ).map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            {kind === "Bank Account" && (
              <>
                <label className="text-[13px] font-medium">
                  Account Number <b className="text-red-400">*</b>
                  <input
                    required
                    inputMode="numeric"
                    value={accountNumber}
                    onChange={(event) =>
                      setAccountNumber(event.target.value.replace(/\D/g, ""))
                    }
                    className={field}
                    placeholder="e.g. 1234567890012"
                  />
                </label>
                <label className="text-[13px] font-medium">
                  Account Type <b className="text-red-400">*</b>
                  <select
                    required
                    value={accountType}
                    onChange={(event) => setAccountType(event.target.value)}
                    className={field}
                  >
                    {[
                      "Current Account",
                      "Savings Account",
                      "Overdraft Account",
                      "Cash Credit Account",
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="text-[13px] font-medium">
                  IFSC Code <b className="text-red-400">*</b>
                  <input
                    required
                    value={ifsc}
                    onChange={(event) =>
                      setIfsc(event.target.value.toUpperCase())
                    }
                    className={field}
                    placeholder="e.g. HDFC0001234"
                    maxLength={11}
                  />
                </label>
                <label className="text-[13px] font-medium">
                  Branch (Optional)
                  <input
                    value={branch}
                    onChange={(event) => setBranch(event.target.value)}
                    className={field}
                    placeholder="e.g. Nagpur Main Branch"
                  />
                </label>
              </>
            )}
            {kind === "Petty Cash" && (
              <label className="text-[13px] font-medium">
                Department / Custodian
                <input
                  value={branch}
                  onChange={(event) => setBranch(event.target.value)}
                  className={field}
                  placeholder="e.g. Operations · Amit Kumar"
                />
              </label>
            )}
            {kind === "Digital Wallet" && (
              <label className="text-[13px] font-medium">
                Wallet ID / UPI ID
                <input
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                  className={field}
                  placeholder="e.g. founder@okhdfcbank"
                />
              </label>
            )}
            {kind === "Fixed Deposit" && (
              <label className="text-[13px] font-medium">
                Deposit Reference
                <input
                  value={accountNumber}
                  onChange={(event) => setAccountNumber(event.target.value)}
                  className={field}
                  placeholder="e.g. FD-2026-001"
                />
              </label>
            )}
            <label className="text-[13px] font-medium sm:col-span-2">
              Opening Balance <b className="text-red-400">*</b>
              <span className="relative mt-1.5 block">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/70">
                  ₹
                </span>
                <input
                  required
                  min="0"
                  type="number"
                  value={balance}
                  onChange={(event) => setBalance(event.target.value)}
                  className={`${field} pl-8`}
                  placeholder="0"
                />
              </span>
            </label>
            <label className="text-[13px] font-medium sm:col-span-2">
              Account Description{" "}
              <span className="font-normal text-white/50">(Optional)</span>
              <textarea
                rows={3}
                maxLength={250}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1.5 w-full resize-y rounded-lg border border-white/[.14] bg-[#202326] px-3 py-2.5 text-[13px] text-white outline-none placeholder:text-white/45 focus:border-[#31c99b]"
                placeholder="e.g. Primary operating account for company expenses and payments..."
              />
              <span className="mt-1 block text-right text-[11px] text-white/50">
                {description.length} / 250
              </span>
            </label>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={operating}
              aria-label="Set as Operating Account"
              onClick={() => setOperating((value) => !value)}
              className={`relative h-7 w-[50px] shrink-0 rounded-full transition ${operating ? "bg-[#25c695]" : "bg-white/20"}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${operating ? "left-[26px]" : "left-1"}`}
              />
            </button>
            <span>
              <b className="block text-[13px] font-semibold">
                Set as Operating Account
              </b>
              <small className="text-[12px] text-white/60">
                Mark this as a primary account used for day-to-day operations.
              </small>
            </span>
          </div>
        </section>
        <section className={`${panel} p-4 sm:p-[18px]`}>
          <h2 className="text-[19px] font-semibold">Account Summary</h2>
          <p className="mt-0.5 text-[13px] text-white/65">
            A quick overview of the account being added.
          </p>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/[.12] bg-[#191c1d] p-3.5">
            <span
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${selected.color === "green" ? "bg-emerald-500/15 text-emerald-300" : selected.color === "purple" ? "bg-purple-500/15 text-purple-300" : selected.color === "blue" ? "bg-blue-500/15 text-blue-300" : "bg-amber-500/15 text-amber-300"}`}
            >
              <Glyph
                name={selected.icon as "bank" | "wallet" | "shield"}
                className="h-7 w-7"
              />
            </span>
            <span className="min-w-0">
              <b className="block truncate text-[16px]">{kind}</b>
              <small className="text-[13px] text-white/65">
                {summarySubtitle}
              </small>
            </span>
          </div>
          <ul className="mt-5 space-y-4 text-[13px]">
            {(kind === "Bank Account"
              ? [
                  ["ledger", "Tracks bank balance and transactions"],
                  ["clock", "Supports fund transfers and reconciliations"],
                  ["cash", "Included in cash & bank balance"],
                  ["home", "Use for company's operational banking"],
                ]
              : kind === "Petty Cash"
                ? [
                    ["cash", "Tracks office cash balance and usage"],
                    ["ledger", "Records cash movements and custodian"],
                    ["clock", "Reconcile cash on a regular schedule"],
                    ["home", "Included in cash & wallet balance"],
                  ]
                : kind === "Digital Wallet"
                  ? [
                      ["wallet", "Tracks digital wallet balance and payments"],
                      ["ledger", "Record incoming and outgoing wallet entries"],
                      ["clock", "Reconcile with wallet provider statements"],
                      ["cash", "Included in cash & wallet balance"],
                    ]
                  : [
                      ["shield", "Tracks reserve and fixed deposit balance"],
                      ["ledger", "Keep deposit reference and bank details"],
                      ["clock", "Review maturity and yield dates"],
                      ["cash", "Included in reserves and total liquidity"],
                    ]
            ).map(([icon, label]) => (
              <li key={label} className="flex items-center gap-3">
                <span className="text-white/65">
                  <Glyph
                    name={
                      icon as
                        | "ledger"
                        | "clock"
                        | "cash"
                        | "home"
                        | "wallet"
                        | "shield"
                    }
                  />
                </span>
                {label}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-white/10 pt-4">
            <div className="flex justify-between gap-3 text-[12px]">
              <span className="text-white/55">Provider</span>
              <span className="text-right">
                {institution || "Not selected"}
              </span>
            </div>
            <div className="mt-2 flex justify-between gap-3 text-[12px]">
              <span className="text-white/55">Opening Balance</span>
              <span>{`₹${openingValue.toLocaleString("en-IN")}`}</span>
            </div>
            <div className="mt-2 flex justify-between gap-3 text-[12px]">
              <span className="text-white/55">Account Status</span>
              <span className="text-emerald-300">
                {kind === "Fixed Deposit" ? "Locked Reserve" : "Active"}
              </span>
            </div>
          </div>
        </section>
        <div className="flex justify-end gap-2 xl:col-span-2">
          <Link
            data-workspace-button="secondary"
            href={backUrl}
            className="inline-flex h-10 items-center rounded-lg border border-white/[.16] bg-white/[.035] px-5 text-[14px] font-medium text-white hover:bg-white/[.08]"
          >
            Cancel
          </Link>
          <button
            data-workspace-button="primary"
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#27c997] to-[#15b982] px-5 text-[14px] font-semibold text-white hover:brightness-110"
          >
            <Glyph name="check" />
            Add Account
          </button>
        </div>
      </form>
    </div>
  );
}
