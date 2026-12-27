"use client";

import { getAccount, readResource, saveResource, subscribe } from "@/lib/workspace-state";
import { calendarDate, dayMilliseconds } from "@/lib/reporting-dates";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { useWorkspaceFinance } from "@/lib/workspace-finance";
import { readTransactions, saveTransactions } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";

import {
  useSyncExternalStore,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

type BankEntry = {
  id: string;
  date: string;
  description: string;
  reference: string;
  amount: number;
  ledgerRef?: string;
  ledgerDescription?: string;
  confidence?: number;
  status: "Suggested" | "Unmatched" | "Discrepancy" | "Matched";
  accountId: string;
};
type HistoryEntry = {
  date: string;
  bankEntry: string;
  matchedRecord: string;
  amount: number;
  status: string;
  reconciledBy: string;
};
type ReconciliationData = {
  entries: BankEntry[];
  history: HistoryEntry[];
  imported?: string[];
};

const dataKey = "founder-os-finance-reconciliation";
const empty: ReconciliationData = { entries: [], history: [] };
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";
const money = (amount: number) =>
  `${amount < 0 ? "-" : "+"}₹${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name:
    | "bank"
    | "shield"
    | "alert"
    | "file"
    | "download"
    | "upload"
    | "search"
    | "close"
    | "check";
  className?: string;
}) {
  const paths = {
    bank: (
      <>
        <path d="m3 9 9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M2 18h20" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    alert: (
      <>
        <path d="m10.3 3.8-8 14A2 2 0 0 0 4 20.8h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4m0 3h.01" />
      </>
    ),
    file: (
      <>
        <path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M14 3v5h5M9 13h6M9 17h6" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v4h16v-4" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="7.2" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    check: (
      <>
        <path d="m5 12 4 4L19 6" />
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

export default function FinanceReconciliationPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { cash, transactions } = useWorkspaceFinance();
  const accounts = cash.accounts.filter((row) => row.kind === "Bank" && row.status === "Active");
  const data = useSyncExternalStore(subscribe, () => readResource(dataKey, empty), () => empty);
  const initialEntry = useSearchParams().get("entry");
  const [selectedAccount, setSelectedAccount] = useState(data.entries.find(({ id }) => id === initialEntry)?.accountId ?? accounts[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState(initialEntry ?? "");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState(initialEntry ? "All Time" : "Last 30 Days");
  const today = useReportingDate();
  const days = range === "Last 90 Days" ? 90 : 30;
  const from = range === "All Time" ? "" : range === "This Month" ? today.slice(0, 8) + "01" : new Date(Date.parse(today) - (days - 1) * dayMilliseconds).toISOString().slice(0, 10);
  const [modal, setModal] = useState<"adjustment" | "import" | null>(null);
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentNote, setAdjustmentNote] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);



  const bankEntries = useMemo(
    () => data.entries.filter((entry) => {
      if (entry.accountId !== selectedAccount) return false;
      const date = calendarDate(entry.date);
      return !from || Boolean(date && date >= from && date <= today);
    }),
    [data.entries, selectedAccount, from, today],
  );
  const selectedEntry =
    bankEntries.find((entry) => entry.id === selectedId) ??
    bankEntries.find((entry) => entry.status === "Suggested") ??
    bankEntries[0];
  const filteredEntries = bankEntries.filter((entry) =>
    `${entry.date} ${entry.description} ${entry.reference}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const matchedCount = bankEntries.filter((entry) => entry.status === "Matched").length;
  const unmatchedCount = bankEntries.filter((entry) => entry.status === "Unmatched" || entry.status === "Suggested").length;
  const percentage = (count: number) => bankEntries.length ? Math.round(count / bankEntries.length * 100) : 0;
  const discrepancyCount =
    bankEntries.filter((entry) => entry.status === "Discrepancy").length;
  const variance =
    bankEntries
      .filter((entry) => entry.status === "Discrepancy")
      .reduce((sum, entry) => sum + Math.abs(entry.amount), 0);

  function announce(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  }

  async function confirmMatch() {
    if (!selectedEntry || selectedEntry.status === "Matched") return;
    const existing = new Set(data.entries.filter((row) => row.status === "Matched").map((row) => row.ledgerRef));
    const candidates = transactions.filter((row) => row.status === "Completed" && row.accountId === selectedEntry.accountId && !existing.has(String(row.id)) && Math.round(Math.abs(row.amount) * 100) === Math.round(Math.abs(selectedEntry.amount) * 100) && (row.kind === "Income") === (selectedEntry.amount > 0));
    const matched = candidates.find((row) => row.reference === selectedEntry.reference) || (candidates.length === 1 ? candidates[0] : undefined);
    if (!matched) { setError("No unique matching transaction was found in this account."); return; }
    const next = { ...data, entries: data.entries.map((entry) => entry.id === selectedEntry.id ? { ...entry, status: "Matched", ledgerRef: String(matched.id), ledgerDescription: matched.description } : entry),
      history: [{ date: selectedEntry.date, bankEntry: selectedEntry.reference, matchedRecord: matched.description, amount: selectedEntry.amount, status: "Matched", reconciledBy: getAccount()?.user.name || "Finance" }, ...data.history] };
    const saved = saveResource(dataKey, next);
    const transaction = saveTransactions(readTransactions().map((row) => row.id === matched.id ? { ...row, reconciliationStatus: "Matched" } : row));
    if (!(await saved) || !(await transaction)) return;
    setError("");
    announce(selectedEntry.reference + " matched and reconciled.");
  }

  async function createAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedEntry) return;
    const amount = Number(adjustmentAmount);
    if (!adjustmentNote.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Enter the adjustment amount and an audit note.");
      return;
    }
    const transactionId = "ADJ-" + crypto.randomUUID();
    const historyEntry: HistoryEntry = {
      date: selectedEntry.date,
      bankEntry: selectedEntry.reference,
      matchedRecord: `${transactionId} — ${adjustmentNote.trim()}`,
      amount: selectedEntry.amount,
      status: "Adjustment",
      reconciledBy: getAccount()?.user.name || "Finance",
    };
    const signed = selectedEntry.amount < 0 ? -amount : amount;
    const ledger = saveTransactions([{ id: transactionId, date: selectedEntry.date, description: adjustmentNote.trim(), amount: signed, kind: signed < 0 ? "Expense" : "Income", category: "Adjustment", method: "Bank", status: "Completed", accountId: selectedEntry.accountId, account: accounts.find((row) => row.id === selectedEntry.accountId)?.name, reference: selectedEntry.reference }, ...readTransactions()]);
    const reconciliation = saveResource(dataKey, { ...data, entries: data.entries.map((entry) => entry.id === selectedEntry.id ? { ...entry, status: "Matched" } : entry), history: [historyEntry, ...data.history] });
    if (!(await ledger) || !(await reconciliation)) return;
    setModal(null);
    setError("");
    setAdjustmentAmount("");
    setAdjustmentNote("");
    announce("Adjustment recorded and reconciliation updated.");
  }

  async function importStatement(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Import a CSV bank statement.");
      return;
    }
    if (!selectedAccount) { setError("Select an active bank account."); return; }
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const imported: BankEntry[] = lines
      .slice(1)
      .map((line, index) => {
        const columns = line
          .split(",")
          .map((value) => value.replace(/^\"|\"$/g, "").trim());
        const [dateText, description, reference, amountText] = columns;
        const amount = Number(amountText?.replace(/[₹,\s]/g, "")) || 0;
        return {
          id: `import-${Date.now()}-${index}`,
          date: dateText || new Date().toLocaleDateString("en-GB"),
          description: description || "Imported bank entry",
          reference: reference || `STMT-${index + 1}`,
          amount,
          status: "Unmatched" as const,
          accountId: selectedAccount,
        };
      })
      .filter((entry) => entry.amount !== 0);
    if (!imported.length) {
      setError(
        "No valid rows found. Use columns: date, description, reference, amount.",
      );
      return;
    }
    if (!(await saveResource(dataKey, { ...data, entries: [...imported, ...data.entries] }))) return;
    setError("");
    setModal(null);
    announce(`${imported.length} statement entries imported.`);
    event.target.value = "";
  }

  function exportReport() {
    const rows = [
      [
        "Date",
        "Bank Description",
        "Reference ID",
        "Amount",
        "Match Status",
        "Ledger Record",
      ],
      ...bankEntries.map((entry) => [
        entry.date,
        entry.description,
        entry.reference,
        String(entry.amount),
        entry.status,
        entry.ledgerRef || "",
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
    anchor.download = `reconciliation-${orgSlug}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
      <header className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1 text-[12px] text-white/55">
            Finance Dashboard <span className="mx-1">/</span>
            <span className="text-white/80">Reconciliation</span>
          </div>
          <h1 className="text-[23px] font-bold tracking-tight sm:text-[26px]">
            Reconciliation
          </h1>
          <p className="mt-0.5 text-[13px] text-white/60">
            Match bank statement entries with internal accounting records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(event) => setRange(event.target.value)}
            aria-label="Date range"
            className="h-9 rounded-lg border border-white/[.13] bg-[#171a1c] px-3 text-[13px] text-white"
          >
            <option>Last 30 Days</option>
            <option>Last 90 Days</option>
            <option>This Month</option>
            <option>All Time</option>
          </select>
          <button
            data-workspace-button="primary"
            onClick={() => {
              setError("");
              router.push(`/${encodeURIComponent(orgSlug)}/finance/reconciliation/csv`);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-3 text-[13px] font-semibold text-white hover:brightness-110"
          >
            <Icon name="upload" className="h-4 w-4" />
            Import Statement
          </button>
        </div>
      </header>
      {notice && (
        <p
          role="status"
          className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200"
        >
          {notice}
        </p>
      )}
      <section className="mb-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Total Entries",
            value: String(bankEntries.length),
            detail: "Bank & Ledger items",
            icon: "bank",
            tone: "blue",
          },
          {
            title: "Matched Entries",
            value: String(matchedCount),
            detail: `${percentage(matchedCount)}% reconciled`,
            icon: "shield",
            tone: "green",
            badge: `${percentage(matchedCount)}%`,
          },
          {
            title: "Unmatched Entries",
            value: String(unmatchedCount),
            detail: "Requires manual review",
            icon: "alert",
            tone: "amber",
            badge: String(unmatchedCount),
          },
          {
            title: "Discrepancies",
            value: String(discrepancyCount),
            detail: `${money(variance)} variance`,
            icon: "alert",
            tone: "red",
            badge: String(discrepancyCount),
          },
        ].map((card) => (
          <article
            key={card.title}
            className={`${panel} flex min-h-[91px] items-center justify-between gap-2 p-3`}
          >
            <div className="min-w-0">
              <p className="truncate text-[12px] text-white/60">{card.title}</p>
              <p className="mt-1 text-[24px] font-semibold leading-7">
                {card.value}
              </p>
              <p
                className={`mt-1 text-[12px] ${card.tone === "green" ? "text-emerald-300" : card.tone === "amber" ? "text-amber-300" : card.tone === "red" ? "text-amber-300" : "text-white/60"}`}
              >
                {card.detail}
              </p>
            </div>
            <div className="relative">
              <span
                className={`grid h-10 w-10 place-items-center rounded-lg ${card.tone === "blue" ? "bg-blue-500/20 text-blue-300" : card.tone === "green" ? "bg-emerald-500/20 text-emerald-300" : card.tone === "amber" ? "bg-amber-500/20 text-amber-300" : "bg-red-500/20 text-red-300"}`}
              >
                <Icon name={card.icon as "bank" | "shield" | "alert"} />
              </span>
              {card.badge && (
                <span
                  className={`absolute -right-1.5 -top-1.5 rounded-full px-1.5 py-0.5 text-[9px] ${card.tone === "green" ? "bg-emerald-500/20 text-emerald-300" : card.tone === "amber" ? "bg-amber-500/20 text-amber-300" : "bg-red-500/20 text-red-300"}`}
                >
                  {card.badge}
                </span>
              )}
            </div>
          </article>
        ))}
      </section>

      <div className="grid items-stretch gap-2.5 xl:grid-cols-[1.18fr_.9fr]">
        <section className={`${panel} p-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[17px] font-semibold">
              Unmatched Bank Statement Entries ({unmatchedCount})
            </h2>
            <select
              value={selectedAccount}
              onChange={(event) => setSelectedAccount(event.target.value)}
              aria-label="Bank account"
              className="h-9 max-w-full rounded-lg border border-white/[.14] bg-[#202326] px-3 text-[13px] text-white"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}{" "}
                  {account.lastFour ? `•••• ${account.lastFour}` : ""}
                </option>
              ))}
            </select>
          </div>
          <label className="mt-3 flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-black/10 px-2.5 text-white/50">
            <Icon name="search" className="h-4 w-4" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search bank description or reference..."
              className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-white/45"
            />
          </label>
          <div className="mt-2 grid grid-cols-[90px_minmax(160px,1fr)_100px_auto] gap-2 border-b border-white/10 px-2 py-2 text-[11px] text-white/60">
            <span>Date</span>
            <span>Bank Description / Reference ID</span>
            <span className="text-right">Amount</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-white/[.1]">
            {filteredEntries
              .filter((entry) => entry.status !== "Matched")
              .map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => setSelectedId(entry.id)}
                  className={`grid w-full grid-cols-[90px_minmax(160px,1fr)_100px_auto] items-center gap-2 rounded-lg px-2 py-2.5 text-left text-[12px] transition ${selectedEntry?.id === entry.id ? "bg-emerald-500/[.1] ring-1 ring-inset ring-emerald-400/70" : "hover:bg-white/[.035]"}`}
                >
                  <span className="text-white/80">{entry.date}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {entry.reference}
                    </span>
                    <span className="block truncate text-[10px] text-white/55">
                      {entry.description}
                    </span>
                  </span>
                  <span
                    className={`whitespace-nowrap text-right font-medium ${entry.amount >= 0 ? "text-emerald-300" : "text-red-400"}`}
                  >
                    {money(entry.amount)}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] ${entry.status === "Suggested" ? "bg-blue-500/15 text-blue-300" : entry.status === "Discrepancy" ? "bg-red-500/15 text-red-300" : "bg-amber-500/15 text-amber-300"}`}
                  >
                    {entry.status === "Suggested" ? "Match ↗" : entry.status}
                  </span>
                </button>
              ))}
            {filteredEntries.filter((entry) => entry.status !== "Matched")
              .length === 0 && (
              <p className="py-8 text-center text-sm text-white/50">
                No unmatched statement entries.
              </p>
            )}
          </div>
        </section>

        <div className="space-y-2.5">
          <section className={`${panel} overflow-hidden`}>
            <h2 className="px-3 pt-3 text-[17px] font-semibold">
              Suggested Ledger Matches &amp; Resolution
            </h2>
            {selectedEntry ? (
              <>
                <div className="mx-3 mt-2 overflow-hidden rounded-lg border border-white/[.11] bg-[#191c1e]">
                  <div className="border-b border-white/10 px-3 py-2.5 text-[14px] font-medium">
                    {selectedEntry.reference}{" "}
                    <span
                      className={
                        selectedEntry.amount >= 0
                          ? "text-emerald-300"
                          : "text-red-300"
                      }
                    >
                      {money(selectedEntry.amount)}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-[12px] text-white/55">
                      Suggested System Match
                    </p>
                    <div className="mt-1 flex items-start justify-between gap-3">
                      <p className="text-[13px] font-medium">
                        {selectedEntry.ledgerRef
                          ? `${selectedEntry.ledgerRef} • ${selectedEntry.ledgerDescription}`
                          : "No confident system match found"}
                      </p>
                      {selectedEntry.ledgerRef && (
                        <span className="whitespace-nowrap text-[13px] text-emerald-300">
                          {money(selectedEntry.amount)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-white/60">
                      Confidence:{" "}
                      <b
                        className={
                          selectedEntry.confidence
                            ? "text-emerald-300"
                            : "text-amber-300"
                        }
                      >
                        {selectedEntry.confidence
                          ? `${selectedEntry.confidence}% Exact Match`
                          : "Manual review required"}
                      </b>
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 p-3 pt-2">
                  <button
                    data-workspace-button="primary"
                    onClick={confirmMatch}
                    disabled={selectedEntry.status === "Matched"}
                    className="h-9 rounded-lg bg-[#28c694] px-3 text-[12px] font-semibold text-white hover:brightness-110 disabled:opacity-50"
                  >
                    Confirm Match
                  </button>
                  <button
                    data-workspace-button="secondary"
                    onClick={() => {
                      setError("");
                      router.push(
                        `/${encodeURIComponent(orgSlug)}/finance/reconciliation/adjustment?entry=${encodeURIComponent(selectedEntry.id)}`,
                      );
                    }}
                    className="h-9 rounded-lg border border-white/15 bg-white/[.025] px-3 text-[12px] text-white hover:bg-white/[.06]"
                  >
                    Create Adjustment
                  </button>
                </div>
              </>
            ) : (
              <p className="p-4 text-sm text-white/55">
                Select a bank entry to review.
              </p>
            )}
          </section>
          <section className={`${panel} p-3`}>
            <h2 className="text-[17px] font-semibold">
              Reconciliation Progress &amp; Summary
            </h2>
            <div className="mt-2 rounded-lg border border-white/10 bg-black/10 p-2.5">
              <div className="flex justify-between text-[12px]">
                <span>
                  {matchedCount} / {bankEntries.length} Matched
                </span>
                <span>
                  {percentage(matchedCount)}
                  %
                </span>
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/10">
                <span
                  className="bg-emerald-400"
                  style={{
                    width: `${percentage(matchedCount)}%`,
                  }}
                />
                <span
                  className="bg-amber-400"
                  style={{
                    width: `${percentage(unmatchedCount)}%`,
                  }}
                />
                <span
                  className="bg-red-400"
                  style={{
                    width: `${percentage(discrepancyCount)}%`,
                  }}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-y-1 text-[11px] text-white/65">
                <span>
                  <i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-emerald-400" />
                  Matched ({matchedCount})
                </span>
                <span>
                  <i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-amber-400" />
                  Pending Review ({unmatchedCount})
                </span>
                <span>
                  <i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-red-400" />
                  Flagged ({discrepancyCount})
                </span>
              </div>
            </div>
            <button
              data-workspace-button="secondary"
              onClick={exportReport}
              className="mt-2 h-8 w-full rounded-lg border border-white/15 text-[12px] text-white hover:bg-white/[.06]"
            >
              Export Reconciliation Report
            </button>
          </section>
        </div>
      </div>

      <section className={`${panel} mt-2.5 overflow-hidden`}>
        <h2 className="px-3 pt-3 text-[17px] font-semibold">
          Recent Reconciled History
        </h2>
        <div className="overflow-x-auto px-3 pb-2">
          <table className="mt-2 w-full min-w-[740px] text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/10 text-white/55">
                <th className="px-2 py-2 font-medium">Date</th>
                <th className="px-2 py-2 font-medium">Bank Entry</th>
                <th className="px-2 py-2 font-medium">Matched Record</th>
                <th className="px-2 py-2 text-right font-medium">Amount</th>
                <th className="px-2 py-2 font-medium">Status</th>
                <th className="px-2 py-2 font-medium">Reconciled By</th>
              </tr>
            </thead>
            <tbody>
              {data.history.slice(0, 8).map((entry, index) => (
                <tr
                  key={`${entry.bankEntry}-${index}`}
                  className="border-b border-white/[.08]"
                >
                  <td className="whitespace-nowrap px-2 py-2.5">
                    {entry.date}
                  </td>
                  <td className="px-2 py-2.5">{entry.bankEntry}</td>
                  <td className="px-2 py-2.5">{entry.matchedRecord}</td>
                  <td
                    className={`whitespace-nowrap px-2 py-2.5 text-right ${entry.amount >= 0 ? "text-emerald-300" : "text-red-400"}`}
                  >
                    {money(entry.amount)}
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">
                      {entry.status}
                    </span>
                  </td>
                  <td className="px-2 py-2.5">{entry.reconciledBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {modal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setModal(null);
              setError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reconciliation-dialog"
            className="w-full max-w-lg rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2
                  id="reconciliation-dialog"
                  className="text-lg font-semibold"
                >
                  {modal === "import"
                    ? "Import bank statement"
                    : "Create reconciliation adjustment"}
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  {modal === "import"
                    ? "Select a CSV with date, description, reference, and amount columns."
                    : `Adjustment for ${selectedEntry?.reference || "selected entry"}`}
                </p>
              </div>
              <button
                onClick={() => setModal(null)}
                aria-label="Close"
                className="rounded p-1 text-white/60 hover:bg-white/10"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200"
              >
                {error}
              </p>
            )}
            {modal === "import" ? (
              <div className="mt-4 rounded-lg border border-dashed border-white/20 p-5 text-center">
                <Icon name="file" className="mx-auto h-8 w-8 text-white/55" />
                <p className="mt-2 text-sm">Upload bank statement CSV</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={importStatement}
                  className="mt-3 block w-full text-xs text-white/60 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
                />
                <p className="mt-2 text-[11px] text-white/45">
                  CSV columns: date, description, reference, amount
                </p>
              </div>
            ) : (
              <form onSubmit={createAdjustment} className="mt-4 space-y-3">
                <label className="block text-xs text-white/70">
                  Adjustment amount
                  <input
                    autoFocus
                    required
                    min="0.01"
                    step="0.01"
                    type="number"
                    value={adjustmentAmount}
                    onChange={(event) =>
                      setAdjustmentAmount(event.target.value)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-[#101313] px-3 text-sm text-white"
                    placeholder="0.00"
                  />
                </label>
                <label className="block text-xs text-white/70">
                  Internal audit note
                  <textarea
                    required
                    rows={3}
                    value={adjustmentNote}
                    onChange={(event) => setAdjustmentNote(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#101313] p-3 text-sm text-white"
                    placeholder="Explain this adjustment"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    data-workspace-button="secondary"
                    type="button"
                    onClick={() => setModal(null)}
                    className="h-9 rounded-lg border border-white/15 px-4 text-sm text-white"
                  >
                    Cancel
                  </button>
                  <button data-workspace-button="primary" className="h-9 rounded-lg bg-[#28c694] px-4 text-sm font-semibold text-white">
                    Create Adjustment
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
