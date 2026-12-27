"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  DashboardIcon,
  useAdminShell,
  type DashboardIconName,
} from "../admin-shell";
import {
  readTransactions,
  saveTransactions,
  subscribeToTransactions,
  transactionStorageKey,
  type StoredTransaction,
} from "../../owner/transactions/transaction-store";

const seedTransactions: StoredTransaction[] = [
  {
    id: 9048,
    date: "03 Dec 2026",
    description: "TechNova Solutions (INV-1048)",
    category: "Client Payment",
    method: "NEFT / RazorpayX",
    status: "Completed",
    amount: 250000,
    kind: "Income",
    reference: "TXN-9048",
    linkedRecord: "INV-1048",
  },
  {
    id: 9047,
    date: "02 Dec 2026",
    description: "AWS India Cloud Services",
    category: "Cloud Infrastructure",
    method: "Corporate Card",
    status: "Pending",
    amount: -12500,
    kind: "Expense",
    reference: "TXN-9047",
  },
  {
    id: 9046,
    date: "30 Nov 2026",
    description: "Digital Growth Co. (INV-1047)",
    category: "Client Payment",
    method: "RTGS / HDFC",
    status: "Completed",
    amount: 180000,
    kind: "Income",
    reference: "TXN-9046",
    linkedRecord: "INV-1047",
  },
  {
    id: 9045,
    date: "28 Nov 2026",
    description: "Figma & SaaS Tools",
    category: "Software Subscription",
    method: "UPI Autopay",
    status: "Completed",
    amount: -4999,
    kind: "Expense",
    reference: "TXN-9045",
  },
  {
    id: 9044,
    date: "25 Nov 2026",
    description: "Retainer Advance",
    category: "Client Payment",
    method: "IMPS",
    status: "Completed",
    amount: 60000,
    kind: "Income",
    reference: "TXN-9044",
  },
  {
    id: 9043,
    date: "22 Nov 2026",
    description: "Staples Office Supply",
    category: "Operations",
    method: "UPI",
    status: "Pending",
    amount: -3200,
    kind: "Expense",
    reference: "TXN-9043",
  },
  {
    id: 9042,
    date: "05 Dec 2026",
    description: "Client Invoice Settlement via NEFT",
    category: "Client Revenue",
    method: "NEFT Bank Transfer",
    status: "Completed",
    amount: 75000,
    kind: "Income",
    reference: "TXN-9042",
    linkedRecord: "INV-1042",
    counterparty: "TechNova Solutions Pvt. Ltd.",
    bankReference: "HDFC00048291044",
    account: "HDFC Bank Current Account •••• 4821",
    baseAmount: 63559,
    gstAmount: 11441,
    reconciliationStatus: "Matched",
    verifiedBy: "Priya Nair (Finance Manager)",
    verifiedAt: "05 Dec 2026, 04:15 PM",
    remarks: "Milestone 2 payment for Enterprise SaaS Retainer — Invoice #INV-1042",
    receiptName: "Bank_Advice_TXN9042.pdf",
  },
  {
    id: 9041,
    date: "18 Nov 2026",
    description: "Apex Retail India (INV-1043)",
    category: "Client Payment",
    method: "NEFT",
    status: "Pending",
    amount: 90000,
    kind: "Income",
    reference: "TXN-9041",
  },
  {
    id: 9040,
    date: "15 Nov 2026",
    description: "AWS Cloud Infrastructure",
    category: "Cloud Infrastructure",
    method: "Pending verification",
    status: "Pending",
    amount: -85000,
    kind: "Expense",
    reference: "TXN-9040",
  },
  {
    id: 9039,
    date: "12 Nov 2026",
    description: "Office rent",
    category: "Operations",
    method: "Bank Transfer",
    status: "Pending",
    amount: -50000,
    kind: "Expense",
    reference: "TXN-9039",
  },
  {
    id: 9038,
    date: "10 Nov 2026",
    description: "Creative Minds Pvt. Ltd. (INV-1038)",
    category: "Client Payment",
    method: "NEFT",
    status: "Completed",
    amount: 120000,
    kind: "Income",
    reference: "TXN-9038",
  },
  {
    id: 9037,
    date: "08 Nov 2026",
    description: "Marketing Agency: SEO Q1",
    category: "Marketing",
    method: "NEFT",
    status: "Failed",
    amount: -50000,
    kind: "Expense",
    reference: "TXN-9037",
  },
];

const money = (value: number) =>
  `₹${Math.round(Math.abs(value)).toLocaleString("en-IN")}`;
const selectClass =
  "h-[34px] appearance-none rounded-[7px] border border-white/[.12] bg-[#191a1a] py-0 pl-[10px] pr-[30px] text-[12px] text-white/75 outline-none transition focus:border-[#31bd79]";
const statusClass: Record<StoredTransaction["status"], string> = {
  Completed: "border-emerald-400/20 bg-emerald-500/20 text-[#70d89f]",
  Pending: "border-amber-400/20 bg-amber-500/20 text-[#ffd374]",
  Failed: "border-rose-400/20 bg-rose-500/20 text-[#ff938c]",
};

function StatCard({
  title,
  value,
  caption,
  tone,
  icon,
  onClick,
}: {
  title: string;
  value: string;
  caption: string;
  tone: string;
  icon: DashboardIconName;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-w-0 rounded-[12px] border p-[13px] text-left transition hover:-translate-y-0.5 hover:brightness-110 ${tone}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[14px] font-medium">{title}</span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15">
          <DashboardIcon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <strong className="mt-1 block text-[27px] font-bold leading-none tracking-[-.03em]">
        {value}
      </strong>
      <span className="mt-1.5 block text-[13px] opacity-80">{caption}</span>
    </button>
  );
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M2 10s2.8-5 8-5 8 5 8 5-2.8 5-8 5-8-5-8-5Z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="10" cy="10" r="2" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function PaginationIcon({
  direction,
}: {
  direction: "first" | "previous" | "next" | "last";
}) {
  const paths = {
    first: "M19 5 12 12l7 7M5 5v14",
    previous: "M15 5 8 12l7 7",
    next: "m9 5 7 7-7 7",
    last: "m5 5 7 7-7 7M19 5v14",
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-3.5 w-3.5"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[direction]} />
    </svg>
  );
}

export default function AdminTransactionsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const { query: globalQuery } = useAdminShell();
  const transactions = useSyncExternalStore(
    subscribeToTransactions,
    () => readTransactions(seedTransactions),
    () => seedTransactions,
  );
  const [tab, setTab] = useState<"All" | "Credits" | "Debits" | "Pending">(
    "All",
  );
  const [search, setSearch] = useState("");
  const [type, setType] = useState("All types");
  const [sort, setSort] = useState("Newest first");
  const [page, setPage] = useState(0);
  const [range, setRange] = useState("Last 30 Days");

const counts = useMemo(
    () => ({
      credits: transactions.filter((item) => item.kind === "Income").length,
      debits: transactions.filter((item) => item.kind === "Expense").length,
      pending: transactions.filter((item) => item.status === "Pending").length,
      inflow: transactions
        .filter((item) => item.kind === "Income")
        .reduce((sum, item) => sum + Math.abs(item.amount), 0),
      outflow: transactions
        .filter((item) => item.kind === "Expense")
        .reduce((sum, item) => sum + Math.abs(item.amount), 0),
    }),
    [transactions],
  );

  const filtered = useMemo(() => {
    const query = `${globalQuery} ${search}`.trim().toLowerCase();
    const result = transactions.filter((item) => {
      const typeMatch =
        type === "All types" ||
        (type === "Credits" ? item.kind === "Income" : item.kind === "Expense");
      const tabMatch =
        tab === "All" ||
        (tab === "Credits" && item.kind === "Income") ||
        (tab === "Debits" && item.kind === "Expense") ||
        (tab === "Pending" && item.status === "Pending");
      const text =
        `${item.reference ?? `TXN-${item.id}`} ${item.date} ${item.description} ${item.category} ${item.method} ${item.status}`.toLowerCase();
      return typeMatch && tabMatch && text.includes(query);
    });
    const byDate = (a: StoredTransaction, b: StoredTransaction) =>
      (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0) || String(a.id).localeCompare(String(b.id), "en-IN", { numeric: true });
    return result.sort((a, b) =>
      sort === "Oldest first"
        ? byDate(a, b)
        : sort === "Amount high to low"
          ? Math.abs(b.amount) - Math.abs(a.amount)
          : sort === "Amount low to high"
            ? Math.abs(a.amount) - Math.abs(b.amount)
            : byDate(b, a),
    );
  }, [transactions, globalQuery, search, type, tab, sort]);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const pageWindowSize = 5;
  const pageWindowStart = Math.max(
    0,
    Math.min(
      currentPage - Math.floor(pageWindowSize / 2),
      pageCount - pageWindowSize,
    ),
  );
  const visiblePages = Array.from(
    { length: Math.min(pageCount, pageWindowSize) },
    (_, index) => pageWindowStart + index,
  );
  const rows = filtered.slice(
    currentPage * pageSize,
    (currentPage + 1) * pageSize,
  );

  function exportCsv() {
    const columns = [
      "Transaction ID",
      "Date",
      "Party / Description",
      "Category",
      "Payment Mode",
      "Amount",
      "Status",
    ];
    const lines = [
      columns,
      ...filtered.map((item) => [
        item.reference ?? `TXN-${item.id}`,
        item.date,
        item.description,
        item.category,
        item.method,
        `${item.kind === "Income" ? "+" : "-"}${Math.abs(item.amount)}`,
        item.status,
      ]),
    ];
    const csv = lines
      .map((line) =>
        line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "founder-os-transactions.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const tabs = [
    { label: "All", count: transactions.length },
    { label: "Credits", count: counts.credits },
    { label: "Debits", count: counts.debits },
    { label: "Pending", count: counts.pending },
  ] as const;
  return (
    <div className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
      <div className="mb-3 flex items-center justify-between gap-3 text-[12px] text-white/55">
        <div>
          Dashboard&nbsp; / &nbsp;
          <span className="text-white">Transactions</span>
        </div>
        <label className="relative">
          <span className="sr-only">Date range</span>
          <select
            value={range}
            onChange={(event) => setRange(event.target.value)}
            className={`${selectClass} pr-7`}
          >
            {[
              "Last 7 Days",
              "Last 30 Days",
              "Last 90 Days",
              "This Year",
              "All Time",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <DashboardIcon
            name="chevronDown"
            className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2"
          />
        </label>
      </div>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[27px] font-bold tracking-[-.03em]">
            Transactions
          </h1>
          <p className="mt-0.5 text-[15px] text-white/60">
            View and track operational payment records and ledger activity.
          </p>
        </div>
        <button
          data-workspace-button="secondary"
          type="button"
          onClick={exportCsv}
          className="inline-flex h-[36px] items-center gap-2 rounded-[8px] border border-white/[.13] bg-[#191a1a] px-3 text-[13px] hover:bg-white/[.07]"
        >
          <DashboardIcon name="receipt" className="h-4 w-4" />
          Export CSV
        </button>
      </header>
      <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <StatCard
          title="Total Transactions"
          value="142"
          caption="+18 this month"
          tone="border-[#37a980] bg-gradient-to-br from-[#12563f] to-[#164e3f] text-[#e9fff5]"
          icon="transactions"
          onClick={() => setTab("All")}
        />
        <StatCard
          title="Credits / Inflows"
          value="?8,50,000"
          caption="24 settled entries"
          tone="border-[#447fbd] bg-gradient-to-br from-[#163c65] to-[#1c4167] text-[#edf6ff]"
          icon="invoices"
          onClick={() => setTab("Credits")}
        />
        <StatCard
          title="Debits / Outflows"
          value="?4,12,500"
          caption="118 expense entries"
          tone="border-[#a058a7] bg-gradient-to-br from-[#4c2855] to-[#482650] text-[#fff1ff]"
          icon="invoices"
          onClick={() => setTab("Debits")}
        />
        <StatCard
          title="Pending Verification"
          value={String(counts.pending)}
          caption="Awaiting finance review"
          tone="border-[#b68a37] bg-gradient-to-br from-[#583e13] to-[#52390f] text-[#fff6db]"
          icon="alertTriangle"
          onClick={() => setTab("Pending")}
        />
      </div>
      <section className="rounded-[12px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,.14)]">
        <div className="mb-[12px] flex flex-wrap items-center justify-between gap-3 border-b border-white/[.1] px-1">
          <div className="flex gap-1">
            {tabs.map(({ label, count }) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setTab(label);
                  setPage(0);
                }}
                className={`border-b-2 px-[12px] py-[8px] text-[13px] transition ${tab === label ? "border-[#e9e9e9] text-white" : "border-transparent text-white/55 hover:text-white"}`}
              >
                {label} ({count})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <label className="flex h-[34px] w-[min(310px,75vw)] items-center gap-2 rounded-[7px] border border-white/[.12] bg-[#191a1a] px-[10px] text-white/55">
              <DashboardIcon name="search" className="h-4 w-4 shrink-0" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                placeholder="Search transactions by ID, party, or reference..."
                aria-label="Search transactions"
                className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Filter transaction type</span>
              <select
                value={type}
                onChange={(event) => {
                  setType(event.target.value);
                  setPage(0);
                }}
                className={selectClass}
              >
                {["All types", "Credits", "Debits"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <DashboardIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Sort transactions</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(0);
                }}
                className={selectClass}
              >
                {[
                  "Newest first",
                  "Oldest first",
                  "Amount high to low",
                  "Amount low to high",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <DashboardIcon
                name="chevronDown"
                className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2"
              />
            </label>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-white/[.075] text-white/75">
                <th className="px-2 py-[8px] font-medium">Transaction ID</th>
                <th className="px-2 py-[8px] font-medium">Date</th>
                <th className="px-2 py-[8px] font-medium">
                  Party / Description
                </th>
                <th className="px-2 py-[8px] font-medium">Category</th>
                <th className="px-2 py-[8px] font-medium">Payment Mode</th>
                <th className="px-2 py-[8px] text-right font-medium">Amount</th>
                <th className="px-2 py-[8px] font-medium">Status</th>
                <th className="px-2 py-[8px] font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-white/[.1] last:border-0 hover:bg-white/[.025]"
                >
                  <td className="whitespace-nowrap px-2 py-[9px]">
                    {item.reference ?? `TXN-${item.id}`}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[9px] text-white/85">
                    {item.date}
                  </td>
                  <td className="px-2 py-[9px]">{item.description}</td>
                  <td className="whitespace-nowrap px-2 py-[9px]">
                    {item.category}
                  </td>
                  <td className="whitespace-nowrap px-2 py-[9px]">
                    {item.method}
                  </td>
                  <td
                    className={`whitespace-nowrap px-2 py-[9px] text-right font-semibold ${item.kind === "Income" ? "text-[#6dd392]" : "text-[#e27e7a]"}`}
                  >
                    {item.kind === "Income" ? "+" : "-"}
                    {money(item.amount)}
                  </td>
                  <td className="px-2 py-[9px]">
                    <span
                      className={`inline-flex rounded-full border px-2 py-[3px] text-[11px] ${statusClass[item.status]}`}
                    >
                      {item.status === "Completed" ? "Verified" : item.status}
                    </span>
                  </td>
                  <td className="px-2 py-[9px]">
                    <Link
                      data-workspace-button="secondary"
                      href={`/${encodeURIComponent(orgSlug)}/admin/transactions/${encodeURIComponent(item.reference ?? `TXN-${item.id}`)}`}
                      className="inline-flex h-[29px] items-center gap-1 rounded-md border border-white/[.12] bg-white/[.035] px-2 text-[11px] hover:bg-white/[.1]"
                    >
                      <EyeIcon />
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="py-12 text-center text-sm text-white/55">
              No transactions match these filters.
            </div>
          )}
        </div>
        <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[.08] pt-2 text-[12px] text-white/65">
          <span>
            Showing {filtered.length ? currentPage * pageSize + 1 : 0}–
            {Math.min((currentPage + 1) * pageSize, filtered.length)} of{" "}
            {filtered.length} transactions
          </span>
          <nav aria-label="Transaction pages" className="flex items-center gap-1">
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={currentPage === 0}
              onClick={() => setPage(0)}
              aria-label="First page"
              className="grid h-8 w-8 place-items-center rounded border border-white/10 text-white/75 transition hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#31bd79] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <PaginationIcon direction="first" />
            </button>
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
              aria-label="Previous page"
              className="grid h-8 w-8 place-items-center rounded border border-white/10 text-white/75 transition hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#31bd79] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <PaginationIcon direction="previous" />
            </button>
            {pageWindowStart > 0 && (
              <span aria-hidden="true" className="px-1 text-white/45">
                …
              </span>
            )}
            {visiblePages.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setPage(pageNumber)}
                aria-label={`Page ${pageNumber + 1}`}
                aria-current={currentPage === pageNumber ? "page" : undefined}
                className={`grid h-8 min-w-8 place-items-center rounded px-2 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#31bd79] ${currentPage === pageNumber ? "bg-white/[.12] text-white" : "text-white/65 hover:bg-white/[.08] hover:text-white"}`}
              >
                {pageNumber + 1}
              </button>
            ))}
            {pageWindowStart + visiblePages.length < pageCount && (
              <span aria-hidden="true" className="px-1 text-white/45">
                …
              </span>
            )}
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={currentPage >= pageCount - 1}
              onClick={() => setPage(currentPage + 1)}
              aria-label="Next page"
              className="grid h-8 w-8 place-items-center rounded border border-white/10 text-white/75 transition hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#31bd79] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <PaginationIcon direction="next" />
            </button>
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={currentPage >= pageCount - 1}
              onClick={() => setPage(pageCount - 1)}
              aria-label="Last page"
              className="grid h-8 w-8 place-items-center rounded border border-white/10 text-white/75 transition hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#31bd79] disabled:cursor-not-allowed disabled:opacity-30"
            >
              <PaginationIcon direction="last" />
            </button>
          </nav>
        </footer>
      </section>
    </div>
  );
}
