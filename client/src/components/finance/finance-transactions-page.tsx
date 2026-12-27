"use client";

import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { financePeriodDays, inFinancePeriod } from "@/lib/workspace-finance";
import {
  readTransactions,
  saveTransactions,
  subscribeToTransactions,
  type StoredTransaction,
} from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";

type Tab = "All" | "Inflows" | "Outflows" | "Pending";
const noTransactions: StoredTransaction[] = [];
const money = (n: number) =>
  (n < 0 ? "-₹" : "+₹") + Math.abs(n).toLocaleString("en-IN");
const statusName = (status: StoredTransaction["status"]) =>
  status === "Completed"
    ? "Verified"
    : status === "Failed"
      ? "Unmatched"
      : "Pending";
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] shadow-lg";

type TransactionIconName =
  | "volume"
  | "inflow"
  | "outflow"
  | "pending"
  | "upload"
  | "download"
  | "plus"
  | "search"
  | "view"
  | "verify";

const transactionIconPaths: Record<TransactionIconName, string> = {
  volume: "M3 20h18M6 17V9m6 8V4m6 13v-6",
  inflow: "M7 17 17 7M8 7h9v9",
  outflow: "M12 4v11m-5-5 5 5 5-5M4 20h16",
  pending:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 7v6m0 4h.01",
  upload: "M12 16V4m-5 5 5-5 5 5M4 20h16",
  download: "M12 4v12m-5-5 5 5 5-5M4 20h16",
  plus: "M12 5v14M5 12h14",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35",
  view: "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  verify: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM8 12l2.5 2.5L16 9",
};

function TransactionIcon({
  name,
  className,
}: {
  name: TransactionIconName;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={transactionIconPaths[name]} />
    </svg>
  );
}

export default function FinanceTransactionsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const rows = useSyncExternalStore(
    subscribeToTransactions,
    () => readTransactions(noTransactions),
    () => noTransactions,
  );
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const range = searchParams.get("range");
  const [tab, setTab] = useState<Tab>(initialTab === "inflows" ? "Inflows" : initialTab === "outflows" ? "Outflows" : "All");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [mode, setMode] = useState("All Payment Modes");
  const [status, setStatus] = useState(range ? "Verified" : "All Statuses");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const filtered = useMemo(
    () =>
      rows.filter((row) => {
        const searchable = [
          row.id,
          row.reference,
          row.description,
          row.category,
          row.method,
        ]
          .join(" ")
          .toLowerCase();
        return (
          searchable.includes(search.toLowerCase()) &&
          (!range || inFinancePeriod(row.date, financePeriodDays(range))) &&
          (tab === "All" ||
            (tab === "Inflows" && row.kind === "Income") ||
            (tab === "Outflows" && row.kind === "Expense") ||
            (tab === "Pending" && row.status === "Pending")) &&
          (category === "All Categories" || row.category === category) &&
          (mode === "All Payment Modes" || row.method === mode) &&
          (status === "All Statuses" || statusName(row.status) === status)
        );
      }),
    [rows, search, tab, category, mode, status, range],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 6));
  const visible = filtered.slice((page - 1) * 6, page * 6);
  const income = rows
    .filter((row) => row.kind === "Income" && row.status === "Completed" && (!range || inFinancePeriod(row.date, financePeriodDays(range))))
    .reduce((sum, row) => sum + Math.round(Math.abs(row.amount) * 100), 0) / 100;
  const outflow = rows
    .filter((row) => row.kind === "Expense" && row.status === "Completed" && (!range || inFinancePeriod(row.date, financePeriodDays(range))))
    .reduce((sum, row) => sum + Math.round(Math.abs(row.amount) * 100), 0) / 100;
  const pending = rows.filter((row) => row.status === "Pending").length;
  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };
  async function updateRows(next: StoredTransaction[]) {
    if (!(await saveTransactions(next))) return;
    setPage(1);
  }
  function verify(row: StoredTransaction) {
    updateRows(
      rows.map((item) =>
        item.id === row.id
          ? {
              ...item,
              status: "Completed",
              verifiedBy: "Finance Manager",
              verifiedAt: new Date().toLocaleString("en-IN"),
            }
          : item,
      ),
    );
    notify("Transaction verified.");
  }
  function exportLedger() {
    const csv = [
      [
        "Transaction ID",
        "Date",
        "Description",
        "Category",
        "Reference",
        "Payment Mode",
        "Amount",
        "Status",
      ],
      ...filtered.map((row) => [
        "TXN-" + row.id,
        row.date,
        row.description,
        row.category,
        row.reference || "",
        row.method,
        String(row.amount),
        statusName(row.status),
      ]),
    ]
      .map((line) =>
        line.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "founder-os-finance-ledger.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  function importCsv(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result)
        .split(/\r?\n/)
        .filter(Boolean)
        .slice(1);
      const imported: StoredTransaction[] = lines.map((line, index) => {
        const cells =
          line
            .match(/("([^"]|"")*"|[^,]*)(,|$)/g)
            ?.map((cell) =>
              cell
                .replace(/,$/, "")
                .replace(/^"|"$/g, "")
                .replaceAll('""', '"'),
            ) ?? line.split(",");
        const amount = Number((cells[4] || "").replace(/[^\d.-]/g, "")) || 0;
        return {
          id: Date.now() + index,
          date: cells[0] || "09 Dec 2026",
          description: cells[1] || "Imported transaction",
          category: cells[2] || "Other",
          reference: cells[3] || "",
          amount,
          method: cells[5] || "Bank Transfer",
          status: "Pending" as const,
          kind: amount >= 0 ? ("Income" as const) : ("Expense" as const),
        };
      });
      if (!imported.length) {
        notify("No transaction rows found in this CSV.");
        return;
      }
      updateRows(imported.concat(rows));
      notify(imported.length + " transactions imported for verification.");
    };
    reader.readAsText(file);
  }
  return (
    <main className="min-h-full bg-[#0d0f0f] px-3 py-3 text-white sm:px-4">
      <p className="mb-2 text-[12px] text-white/60">
        <a
          href={"/" + encodeURIComponent(orgSlug) + "/finance/dashboard"}
          className="text-emerald-300 hover:text-emerald-200"
        >
          Finance Dashboard
        </a>
        &nbsp; / &nbsp;<span className="text-white">Transactions</span>
      </p>
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-bold tracking-[-.025em]">
            Transactions
          </h1>
          <p className="mt-0.5 text-[13px] text-white/65">
            Record, verify, and audit company financial transactions and payment
            entries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importCsv(file);
              event.target.value = "";
            }}
          />
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={() => fileInput.current?.click()}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-[7px] border border-white/[.14] bg-[#191b1d] px-3 text-[12px] text-white hover:bg-white/[.06]"
          >
            <TransactionIcon name="upload" className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={exportLedger}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-[7px] border border-white/[.14] bg-[#191b1d] px-3 text-[12px] text-white hover:bg-white/[.06]"
          >
            <TransactionIcon name="download" className="h-3.5 w-3.5" />
            Export Ledger
          </button>
          <Link
            data-workspace-button="primary"
            href={"/" + encodeURIComponent(orgSlug) + "/finance/transactions/add"}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-[7px] bg-[#147a5e] px-3 text-[12px] font-medium text-white hover:bg-[#116b52]"
          >
            <TransactionIcon name="plus" className="h-3.5 w-3.5" />
            Add Transaction
          </Link>
        </div>
      </header>

      <section className="mb-[9px] grid gap-[9px] sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          title="Total Volume"
          value={"₹" + (income + outflow).toLocaleString("en-IN")}
          badge="+14.2%"
          note="vs last month"
          icon="volume"
          color="emerald"
        />
        <Metric
          title="Total Inflows"
          value={"₹" + income.toLocaleString("en-IN")}
          badge="Credits"
          note={
            rows.filter((row) => row.amount > 0).length + " credited entries"
          }
          icon="inflow"
          color="green"
        />
        <Metric
          title="Total Outflows"
          value={"₹" + outflow.toLocaleString("en-IN")}
          badge="Debits"
          note={
            rows.filter((row) => row.amount < 0).length + " debited entries"
          }
          icon="outflow"
          color="purple"
        />
        <Metric
          title="Unverified / Pending"
          value={String(pending)}
          badge="Review"
          note="Awaiting verification"
          icon="pending"
          color="amber"
        />
      </section>

      <section className={panel + " p-[9px] sm:p-[10px]"}>
        <nav
          aria-label="Transaction type"
          className="flex gap-1 border-b border-white/[.1] px-1 pb-1.5"
        >
          {(["All", "Inflows", "Outflows", "Pending"] as const).map((name) => {
            const count =
              name === "All"
                ? rows.length
                : name === "Inflows"
                  ? rows.filter((row) => row.amount > 0).length
                  : name === "Outflows"
                    ? rows.filter((row) => row.amount < 0).length
                    : pending;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setTab(name);
                  setPage(1);
                }}
                className={[
                  "relative px-2 py-1.5 text-[12px]",
                  tab === name
                    ? "text-white after:absolute after:bottom-[-6px] after:left-1 after:right-1 after:h-[2px] after:bg-[#43d2a5]"
                    : "text-white hover:text-white",
                ].join(" ")}
              >
                {name} <span className="text-white/50">({count})</span>
              </button>
            );
          })}
        </nav>
        <div className="my-2 grid gap-2 sm:grid-cols-[minmax(200px,1fr)_repeat(3,minmax(115px,.22fr))]">
          <label className="flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-white/55">
            <TransactionIcon name="search" className="h-3.5 w-3.5 shrink-0" />
            <input
              aria-label="Search transactions"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by transaction ID, reference, or party..."
              className="w-full min-w-0 bg-transparent text-[11px] text-white outline-none placeholder:text-white/50"
            />
          </label>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Categories</option>
            {Array.from(new Set(rows.map((row) => row.category))).map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
          <select
            aria-label="Filter by payment mode"
            value={mode}
            onChange={(event) => {
              setMode(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Payment Modes</option>
            {Array.from(new Set(rows.map((row) => row.method))).map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Statuses</option>
            {["Verified", "Pending", "Unmatched"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[970px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="bg-white/[.075] text-white/90">
                {[
                  "Transaction ID",
                  "Date",
                  "Party / Description",
                  "Category",
                  "Reference No.",
                  "Amount",
                  "Status",
                  "Actions",
                ].map((name) => (
                  <th
                    key={name}
                    className={
                      "px-2 py-2 font-medium " +
                      (name === "Amount" || name === "Actions"
                        ? "text-right"
                        : "")
                    }
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const label = statusName(row.status);
                const color =
                  label === "Verified"
                    ? "border-emerald-400/45 bg-emerald-500/20 text-emerald-200"
                    : label === "Pending"
                      ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                      : "border-white/20 bg-white/10 text-white/70";
                return (
                  <tr
                    key={row.id}
                    className="border-b border-white/[.1] transition-colors last:border-0 hover:bg-white/[.025]"
                  >
                    <td className="whitespace-nowrap px-2 py-[10px]">
                      TXN-{row.id}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[10px]">
                      {row.date}
                    </td>
                    <td className="max-w-[250px] px-2 py-[10px]">
                      <span className="block truncate">{row.description}</span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-[10px]">
                      {row.category}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[10px]">
                      {row.reference || "—"}
                    </td>
                    <td
                      className={
                        "whitespace-nowrap px-2 py-[10px] text-right font-semibold " +
                        (row.amount >= 0 ? "text-emerald-300" : "text-rose-300")
                      }
                    >
                      {money(row.amount)}
                    </td>
                    <td className="px-2 py-[10px]">
                      <span
                        className={
                          "rounded-full border px-2 py-1 text-[10px] " + color
                        }
                      >
                        {label}
                      </span>
                    </td>
                    <td className="px-2 py-[10px]">
                      <div className="flex items-center justify-end gap-2 text-[11px]">
                        <Link
                          href={
                            "/" +
                            encodeURIComponent(orgSlug) +
                            "/finance/transactions/" +
                            row.id
                          }
                          className="text-white/75 hover:text-white"
                        >
                          <TransactionIcon
                            name="view"
                            className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
                          />
                          View
                        </Link>
                        {row.status === "Pending" && (
                          <button
                            type="button"
                            onClick={() => verify(row)}
                            className="text-white hover:text-white/80"
                          >
                            <TransactionIcon
                              name="verify"
                              className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
                            />
                            Verify
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-[12px] text-white/50"
                  >
                    No transactions match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[.1] pt-2 text-[11px] text-white/65">
          <span>
            Showing {filtered.length ? (page - 1) * 6 + 1 : 0}–
            {Math.min(page * 6, filtered.length)} of {filtered.length}{" "}
            transactions
          </span>
          <div className="flex gap-1">
            <button
              data-workspace-button="secondary"
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="h-[28px] w-[30px] rounded-[6px] border border-white/[.12] disabled:opacity-30"
            >
              ‹‹
            </button>
            <button
              data-workspace-button="secondary"
              type="button"
              aria-label="Next page"
              disabled={page >= pages}
              onClick={() => setPage((value) => Math.min(pages, value + 1))}
              className="h-[28px] w-[30px] rounded-[6px] border border-white/[.12] disabled:opacity-30"
            >
              ›
            </button>
          </div>
        </footer>
      </section>

      {notice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg"
        >
          {notice}
        </div>
      )}
    </main>
  );
}

function Metric({
  title,
  value,
  badge,
  note,
  icon,
  color,
}: {
  title: string;
  value: string;
  badge: string;
  note: string;
  icon: TransactionIconName;
  color: string;
}) {
  const shades: Record<string, string> = {
    emerald: "border-[#46ab87] bg-gradient-to-br from-[#14352e] to-[#151d1c]",
    green: "border-[#46ab87] bg-gradient-to-br from-[#104d3c] to-[#123c32]",
    purple: "border-[#9363bb] bg-gradient-to-br from-[#36234b] to-[#211927]",
    amber: "border-[#bd943e] bg-gradient-to-br from-[#493911] to-[#282215]",
  };
  const accents: Record<string, string> = {
    emerald: "bg-emerald-500/25 text-emerald-200",
    green: "bg-emerald-500/25 text-emerald-200",
    purple: "bg-violet-500/30 text-violet-200",
    amber: "bg-amber-500/30 text-amber-200",
  };
  return (
    <article
      className={
        "flex min-h-[78px] items-center gap-2.5 rounded-[10px] border px-2.5 py-2 " +
        shades[color]
      }
    >
      <span
        className={
          "grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[9px] " +
          accents[color]
        }
      >
        <TransactionIcon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[11px]">{title}</span>
          <span
            className={
              "rounded-full px-1.5 py-0.5 text-[8px] " + accents[color]
            }
          >
            {badge}
          </span>
        </div>
        <strong className="mt-0.5 block truncate text-[20px] leading-none">
          {value}
        </strong>
        <p className="mt-1 truncate text-[9px] text-white/70">{note}</p>
      </div>
    </article>
  );
}
