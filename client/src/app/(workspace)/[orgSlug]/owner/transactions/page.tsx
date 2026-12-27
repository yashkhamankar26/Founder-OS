"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { useWorkspaceFinance } from "@/lib/workspace-finance";
import { getTransactionMetrics } from "./transaction-metrics";

type TxStatus = "Completed" | "Pending" | "Failed";
const money = (value: number) => `₹${Math.abs(value).toLocaleString("en-IN")}`;
const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  signDisplay: "negative",
});
const comparisonPercent = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const neutralTag = "bg-white/10 text-white/75";
const positiveTag = "bg-[#173e2a] text-[#64ce8a]";
const attentionTag = "bg-[#624817] text-[#f4d079]";
const overdueTag = "bg-[#5a2928] text-[#f28b84]";
const comparisonCaption = "Month to date vs. same days last month";

function comparisonBadge(current: number, previous: number, higherIsBetter: boolean) {
  if (previous === 0) return { tag: current ? "No prior total" : "No activity", tagClass: neutralTag };
  const change = (current - previous) / previous;
  const tagClass = change === 0 ? neutralTag : (change > 0) === higherIsBetter ? positiveTag : attentionTag;
  return { tag: comparisonPercent.format(change), tagClass };
}

function sparklinePath(values: number[]) {
  if (values.length === 0) return undefined;

  const points = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const valueRange = max - min || 1;

  return points
    .map((value, index) => {
      const x = 2 + (index * 106) / (points.length - 1);
      const y = 40 - ((value - min) / valueRange) * 34;
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

const categoryColors: Record<string, string> = {
  "Client Payment": "bg-[#1d5236] text-[#78d59b]",
  "Cloud & Hosting": "bg-[#45315f] text-[#c7a7f4]",
  Software: "bg-[#204d73] text-[#8fc9f2]",
  Payroll: "bg-[#493267] text-[#c6a5ec]",
  Marketing: "bg-[#604718] text-[#f2cb6b]",
  Operations: "bg-[#4a4b4d] text-white/85",
};
const statusColors: Record<TxStatus, string> = {
  Completed: "bg-[#1d5236] text-[#78d59b]",
  Pending: "bg-[#624817] text-[#f4d079]",
  Failed: "bg-[#5a2928] text-[#f28b84]",
};

function Sparkline({
  color,
  fill,
  path,
}: {
  color: string;
  fill: string;
  path: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 110 44"
      preserveAspectRatio="none"
      className="h-[36px] w-[92px] shrink-0 self-end"
    >
      <defs>
        <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".4" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${path} L110 44 L0 44Z`} fill={`url(#${fill})`} />
      <path
        pathLength={1}
        className="transactions-spark-line"
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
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

function StatCard({
  title,
  value,
  tag,
  tagClass,
  caption,
  color,
  fill,
  path,
  onClick,
}: {
  title: string;
  value: string;
  tag: string;
  tagClass: string;
  caption: string;
  color: string;
  fill: string;
  path?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${title}: ${value}. ${tag}. ${caption}. Filter transactions.`}
      className="group flex min-h-[90px] w-full flex-col justify-between gap-1 rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[10px] py-[8px] text-left transition hover:-translate-y-0.5 hover:border-white/[0.2] hover:bg-[linear-gradient(145deg,#222424,#191a1a)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-[12px] font-medium">{title}</h2>
        <span
          className={`shrink-0 rounded-full px-[7px] py-[3px] text-[10px] ${tagClass}`}
        >
          {tag}
        </span>
      </div>
      <div className="flex min-w-0 items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            key={value}
            aria-live="polite"
            className="transactions-row whitespace-nowrap text-[21px] font-bold leading-6 tracking-[-0.03em]"
          >
            {value}
          </p>
          <p className="mt-[2px] text-[11px] text-white/65">
            {caption}
          </p>
        </div>
        {path && <Sparkline key={path} color={color} fill={fill} path={path} />}
      </div>
    </button>
  );
}

export default function OwnerTransactionsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const selectedTransactionId = useSearchParams().get("transaction");
  const transactionsPath = `/${encodeURIComponent(orgSlug)}/owner/transactions`;
  const { transactions, invoices } = useWorkspaceFinance();
  const today = useReportingDate();
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [headerSearch, setHeaderSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [status, setStatus] = useState("All statuses");
  const [method, setMethod] = useState("All methods");
  const [filterOpen, setFilterOpen] = useState(false);
  const [monthToDate, setMonthToDate] = useState(false);

  const { current, previous, daily, currentTransactionIds, pending, overdue } = useMemo(
    () => getTransactionMetrics(transactions, invoices, today),
    [transactions, invoices, today],
  );
  const net = current.inflow - current.outflow;
  const cashFlowStatus = !current.completedCount ? "No activity" : net > 0 ? "Net inflow" : net < 0 ? "Net outflow" : "Break-even";
  const clearanceStatus = overdue.count ? "Payment overdue" : pending.count ? "Awaiting clearance" : "All clear";
  const clearanceCaption = overdue.count
    ? `${overdue.count} overdue ${overdue.count === 1 ? "invoice" : "invoices"} · ${inr.format(overdue.balance / 100)} due`
    : pending.count ? `${pending.count} pending ${pending.count === 1 ? "transaction" : "transactions"}` : "No pending transactions or overdue invoices";

  const visibleTransactions = useMemo(
    () =>
      transactions.filter((item) => {
        if (selectedTransactionId) return String(item.id) === selectedTransactionId;
        if (monthToDate && !currentTransactionIds.has(item.id)) return false;

        const matchesTab =
          tab === "All" ||
          (tab === "Income" && item.kind === "Income") ||
          (tab === "Expenses" && item.kind === "Expense") ||
          (tab === "Pending" && item.status === "Pending");
        const query = `${search} ${headerSearch}`.trim().toLowerCase();
        const matchesSearch =
          !query ||
          `${item.date} ${item.description} ${item.category} ${item.method} ${item.status}`
            .toLowerCase()
            .includes(query);
        return (
          matchesTab &&
          matchesSearch &&
          (category === "All categories" || item.category === category) &&
          (status === "All statuses" || item.status === status) &&
          (method === "All methods" || item.method === method)
        );
      }),
    [transactions, selectedTransactionId, monthToDate, currentTransactionIds, tab, search, headerSearch, category, status, method],
  );

  function filterByMetric(nextTab: string, nextStatus: string) {
    if (selectedTransactionId) router.replace(transactionsPath, { scroll: false });
    setTab(nextTab);
    setStatus(nextStatus);
    setMonthToDate(nextStatus === "Completed");
    setCategory("All categories");
    setMethod("All methods");
    setSearch("");
    setHeaderSearch("");
    window.requestAnimationFrame(() => {
      document.getElementById("transaction-list")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function exportCsv() {
    const rows = [
      [
        "Date & Time",
        "Description / Merchant",
        "Category",
        "Payment Method",
        "Status",
        "Amount",
      ],
      ...visibleTransactions.map((item) => [
        item.date,
        item.description,
        item.category,
        item.method,
        item.status,
        item.amount.toString(),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "founder-os-transactions.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const selectClass =
    "h-[34px] appearance-none rounded-[7px] border border-white/[0.12] bg-[#191a1a] py-0 pl-[10px] pr-[34px] text-[12px] text-white/75 outline-none transition focus:border-[#31bd79] focus:ring-2 focus:ring-[#20b987]/15";

  return (
    <OwnerWorkspacePage
      activePage="Transactions"
      title="Transactions"
      description="View, filter, and manage all incoming and outgoing business transactions."
      searchValue={headerSearch}
      onSearchChange={setHeaderSearch}
      actions={
        <>
          <button
            type="button"
            aria-expanded={filterOpen && !selectedTransactionId}
            aria-controls="quick-filters"
            onClick={() => {
              if (selectedTransactionId) {
                router.replace(`${transactionsPath}#transaction-list`);
                setFilterOpen(true);
                return;
              }
              setFilterOpen((open) => !open);
            }}
            className={`inline-flex h-[30px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[7px] border px-[10px] text-[12px] transition-colors ${
              filterOpen
                ? "border-[#30bd78] bg-[#183424] text-white"
                : "border-white/[0.12] bg-[#191a1a] text-white/85 hover:bg-white/[0.06]"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px]" fill="none">
              <path d="M2.5 3.5h11L9.25 8v4l-2.5 1V8L2.5 3.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
            </svg>
            Filter
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex h-[30px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-[12px] text-white/85 transition-colors hover:bg-white/[0.06]"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px]" fill="none">
              <path d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3.5 10.5v2h9v-2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
            </svg>
            Export CSV
          </button>
          <Link
            href={`${transactionsPath}/add`}
            className="inline-flex h-[30px] shrink-0 items-center gap-[6px] whitespace-nowrap rounded-[7px] bg-[#20ad6b] px-[11px] text-[12px] font-medium text-white transition-colors hover:bg-[#28c67b]"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px]" fill="none">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
            </svg>
            Add Transaction
          </Link>
        </>
      }
    >
      <div className="grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
          <StatCard
            title="Total Inflow"
            value={inr.format(current.inflow / 100)}
            {...comparisonBadge(current.inflow, previous.inflow, true)}
            caption={comparisonCaption}
            color="#56d293"
            fill="inflow-fill"
            path={current.inflow ? sparklinePath(daily.map((day) => day.inflow)) : undefined}
            onClick={() => filterByMetric("Income", "Completed")}
          />
          <StatCard
            title="Total Outflow"
            value={inr.format(current.outflow / 100)}
            {...comparisonBadge(current.outflow, previous.outflow, false)}
            caption={comparisonCaption}
            color="#a87de3"
            fill="outflow-fill"
            path={current.outflow ? sparklinePath(daily.map((day) => day.outflow)) : undefined}
            onClick={() => filterByMetric("Expenses", "Completed")}
          />
          <StatCard
            title="Net Cash Flow"
            value={inr.format(net / 100)}
            tag={cashFlowStatus}
            tagClass={net > 0 ? positiveTag : net < 0 ? attentionTag : neutralTag}
            caption={current.completedCount ? "Month to date · inflow less outflow" : "No completed transactions this month"}
            color="#edaa59"
            fill="net-fill"
            path={current.completedCount ? sparklinePath(daily.map((day) => day.inflow - day.outflow)) : undefined}
            onClick={() => filterByMetric("All", "Completed")}
          />
          <StatCard
            title="Pending Clearance"
            value={inr.format(pending.amount / 100)}
            tag={clearanceStatus}
            tagClass={overdue.count ? overdueTag : pending.count ? attentionTag : neutralTag}
            caption={clearanceCaption}
            color="#e9b44f"
            fill="pending-fill"
            path={sparklinePath(pending.amounts.slice(0, 6).reverse())}
            onClick={() => filterByMetric("Pending", "All statuses")}
          />
        </div>

        <section id="transaction-list" className="mt-[10px] scroll-mt-32 rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1b1c1c,#171818)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
          {selectedTransactionId && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-white/75">Transaction from search</span>
              <Link href={`${transactionsPath}#transaction-list`} className="text-emerald-300 hover:underline">
                Back to transaction list
              </Link>
            </div>
          )}
          <div className={selectedTransactionId ? "hidden" : "mb-[16px] flex flex-wrap items-center justify-between gap-3"}>
            <div className="flex rounded-[8px] border border-white/[0.12] bg-[#191a1a] p-[2px]">
              {["All", "Income", "Expenses", "Pending"].map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => setTab(item)}
                  className={`rounded-[6px] px-[11px] py-[5px] text-[12px] ${tab === item ? "bg-[#303131] text-white underline underline-offset-[6px]" : "text-white/65 hover:text-white"}`}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex h-[34px] w-[220px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-white/55">
                <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px] shrink-0" fill="none">
                  <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.3" />
                  <path d="m10.5 10.5 3 3" stroke="currentColor" strokeLinecap="round" strokeWidth="1.3" />
                </svg>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                  aria-label="Search transactions"
                  className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45"
                />
              </label>
              <div className="relative">
                <select
                  aria-label="Filter by category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className={selectClass}
                >
                  {[
                    "All categories",
                    ...Array.from(
                      new Set(transactions.map((item) => item.category)),
                    ),
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                <SelectChevron />
              </div>
              <div className="relative">
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className={selectClass}
                >
                  {["All statuses", "Completed", "Pending", "Failed"].map(
                    (item) => (
                      <option key={item}>{item}</option>
                    ),
                  )}
                </select>
                <SelectChevron />
              </div>
              <div className="relative">
                <select
                  aria-label="Filter by payment method"
                  value={method}
                  onChange={(event) => setMethod(event.target.value)}
                  className={selectClass}
                >
                  {[
                    "All methods",
                    ...Array.from(
                      new Set(transactions.map((item) => item.method)),
                    ),
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            </div>
          </div>
          {monthToDate && !selectedTransactionId && (
            <button
              type="button"
              onClick={() => setMonthToDate(false)}
              aria-label="Remove month-to-date filter"
              className="mb-3 rounded-full border border-white/15 px-2.5 py-1 text-[11px] hover:bg-white/10"
            >
              Month to date <span aria-hidden="true">×</span>
            </button>
          )}
          {filterOpen && !selectedTransactionId && (
            <div id="quick-filters" className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.08] bg-black/10 px-3 py-2 text-[11px] text-white/60">
              <span>Quick filters:</span>
              <button
                type="button"
                onClick={() => {
                  setTab("Pending");
                  setStatus("All statuses");
                }}
                className="rounded-full border border-white/10 px-2.5 py-1 hover:bg-white/10"
              >
                Needs review
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("Expenses");
                  setStatus("Failed");
                }}
                className="rounded-full border border-white/10 px-2.5 py-1 hover:bg-white/10"
              >
                Failed expenses
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("All");
                  setCategory("All categories");
                  setStatus("All statuses");
                  setMethod("All methods");
                  setSearch("");
                  setMonthToDate(false);
                }}
                className="ml-auto text-[#72d69a] hover:text-white"
              >
                Clear filters
              </button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-white/[0.07] text-white/65">
                  <th className="px-[11px] py-[10px] font-medium">
                    Date &amp; Time
                  </th>
                  <th className="px-[11px] py-[10px] font-medium">
                    Description / Merchant
                  </th>
                  <th className="px-[11px] py-[10px] font-medium">Category</th>
                  <th className="px-[11px] py-[10px] font-medium">
                    Payment Method
                  </th>
                  <th className="px-[11px] py-[10px] font-medium">Status</th>
                  <th className="px-[11px] py-[10px] text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((item) => (
                  <tr
                    key={item.id}
                    className="transactions-row border-b border-white/[0.1] last:border-b-0 hover:bg-white/[0.025]"
                  >
                    <td className="whitespace-nowrap px-[11px] py-[11px] text-white/85">
                      {item.date}
                    </td>
                    <td className="px-[11px] py-[11px]">{item.description}</td>
                    <td className="px-[11px] py-[11px]">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-[10px] py-[4px] ${categoryColors[item.category] ?? "bg-white/10 text-white/80"}`}
                      >
                        {item.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-[11px] py-[11px]">
                      {item.method}
                    </td>
                    <td className="px-[11px] py-[11px]">
                      <span
                        className={`inline-flex rounded-full px-[10px] py-[4px] ${statusColors[item.status]}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td
                      className={`whitespace-nowrap px-[11px] py-[11px] text-right font-medium ${item.kind === "Income" ? "text-[#75d595]" : "text-white/90"}`}
                    >
                      {item.kind === "Income" ? "+" : "-"}
                      {money(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleTransactions.length === 0 && (
              <div className="py-12 text-center text-sm text-white/55">
                {selectedTransactionId ? "This transaction could not be found." : "No transactions match these filters."}
              </div>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px] text-white/55">
            <span>
              Showing {visibleTransactions.length} of {transactions.length}{" "}
              transactions
            </span>
            <span>Amounts in INR</span>
          </div>
        </section>
    </OwnerWorkspacePage>
  );
}
