"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { currency, financePeriodDays, financePeriodSummary, invoiceBalance, useWorkspaceFinance } from "@/lib/workspace-finance";
import { FinanceActionCentre } from "@/components/finance/finance-action-centre";
import { WorkspaceRoleBadge } from "@/components/layouts/workspace-role-badge";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { dayMilliseconds } from "@/lib/reporting-dates";
import { getAccount, readResource } from "@/lib/workspace-state";

type DashboardIconName =
  | "wallet"
  | "expense"
  | "bank"
  | "invoice"
  | "debit"
  | "review"
  | "cloud"
  | "campaign"
  | "supplies";

const iconPaths: Record<DashboardIconName, string> = {
  wallet:
    "M3 6.5A2.5 2.5 0 0 1 5.5 4H20v15H5.5A2.5 2.5 0 0 1 3 16.5zM3 8h17M16 13h4",
  expense:
    "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8M8 16h5",
  bank: "m2 9 10-6 10 6M4 10v8m5-8v8m6-8v8m5-8v8M3 21h18M2 18h20",
  invoice: "M6 3h9l4 4v14H6zM15 3v5h5M9 12h7M9 16h7",
  debit: "M4 12h15m-5-5 5 5-5 5M5 5v14",
  review: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM8 12l2.5 2.5L16 9",
  cloud:
    "M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18Z",
  campaign:
    "M3 11v2a2 2 0 0 0 2 2h2l9 5V5l-9 5H5a2 2 0 0 0-2 1ZM7 15l2 6h4l-3-5M18 9a5 5 0 0 1 0 6",
  supplies:
    "M4 9h16l1 12H3L4 9ZM8 9V6a4 4 0 0 1 8 0v3M9 14h.01M15 14h.01",
};

function DashboardIcon({
  name,
  className,
}: {
  name: DashboardIconName;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

function MetricCard({
  title,
  value,
  badge,
  icon,
  note,
  tone,
  href,
}: {
  title: string;
  value: string;
  badge: string;
  icon: DashboardIconName;
  note: string;
  tone: string;
  href: string;
}) {
  return (
    <Link href={href} className="rounded-[9px] border border-white/[.13] bg-[linear-gradient(145deg,#1a1d1e,#131617)] p-[9px] shadow-[0_4px_14px_rgba(0,0,0,.2)] hover:border-white/30 focus-visible:outline-2 focus-visible:outline-emerald-400">
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[11px] font-medium">{title}</span>
        <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${tone}`}>
          {badge}
        </span>
      </div>
      <strong className="mt-1 block text-[19px] leading-none tracking-[-.02em]">
        {value}
      </strong>
      <div className="mt-2 flex items-center gap-2 border-t border-white/[.08] pt-1.5">
        <span
          className={`grid h-[24px] w-[25px] place-items-center rounded-md ${tone}`}
        >
          <DashboardIcon name={icon} className="h-4 w-4" />
        </span>
        <span className="min-w-0 text-[9px] leading-[13px] text-white/65">
          {note}
        </span>
      </div>
    </Link>
  );
}

export default function FinanceDashboardPage() {
  const [dateRange, setDateRange] = useState("Last 30 Days");
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { cash, invoices, expenses, transactions } = useWorkspaceFinance();
  const base = `/${encodeURIComponent(orgSlug)}/finance`;
  const today = Date.parse(useReportingDate());
  const summaryData = { transactions, invoices, expenses };
  const { income, outgoing, netMovement, invoiced, receivables: open, payables, series, transactions: periodTransactions } = financePeriodSummary(summaryData, dateRange, new Date(today));
  const prior = financePeriodSummary(summaryData, dateRange, new Date(today - financePeriodDays(dateRange) * dayMilliseconds));
  const comparison = (current: number, previous: number) => previous > 0
    ? new Intl.NumberFormat("en-IN", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 }).format((current - previous) / previous) + " vs previous period"
    : "No comparison available";
  const balance = cash.accounts.reduce((sum, row) => sum + Math.round(row.balance * 100), 0) / 100;
  const max = Math.max(1, ...series.flatMap((row) => [row.income, row.expenses]));
  const path = (key: "income" | "expenses") => series.map((row, index) => (index ? "L" : "M") + (index * 90) + " " + (200 - 180 * row[key] / max)).join(" ");
  const chart = { income: path("income"), expenses: path("expenses"), labels: series.map((row) => row.label) };
  const entries = readResource<{ entries: { status: string }[] }>("reconciliation", { entries: [] }).entries;
  const reconciled = entries.filter((row) => row.status === "Matched").length;
  const matchedPercent = entries.length ? (reconciled / entries.length) * 100 : 0;
  const pendingCount = expenses.filter((row) => row.status === "Pending").length;
  const expenseGroups = new Map<string, number>();
  for (const row of periodTransactions) {
    if (row.kind === "Expense" && row.status === "Completed") {
      expenseGroups.set(row.category, (expenseGroups.get(row.category) || 0) + Math.abs(row.amount));
    }
  }
  const breakdownTotal = [...expenseGroups.values()].reduce((sum, amount) => sum + amount, 0);
  const colors = ["#30c991", "#4e9de1", "#a478df", "#db718e", "#f4c554", "#9aa0a6"];
  let start = 0;
  const breakdown = [...expenseGroups].map(([name, amount], index) => {
    const color = colors[index % colors.length];
    const percent = breakdownTotal ? amount / breakdownTotal * 100 : 0;
    const segment = color + " " + start + "% " + (start + percent) + "%";
    start += percent;
    return { name, percent, color, segment };
  });

  return (
    <main className="w-full min-w-0 bg-[#0d0f0f] px-3 py-2 text-white sm:px-4 lg:px-[14px]">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[20px] font-bold tracking-[-.025em] sm:text-[22px]">
              Good Morning, {getAccount()?.user.name ?? "Finance Manager"}! <span aria-hidden="true">👋</span>
            </h1>
            <WorkspaceRoleBadge />
          </div>
          <p className="mt-0.5 text-[11px] text-white/75">
            Monitor your company&apos;s financial health and daily financial
            operations.
          </p>
        </div>
        <select
          aria-label="Date range"
          value={dateRange}
          onChange={(event) => setDateRange(event.target.value)}
          className="h-[27px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[10px] text-white"
        >
          <option>Last 30 Days</option>
          <option>Last 90 Days</option>

          <option>Last 365 Days</option>
        </select>
      </header>

      <FinanceActionCentre />
      <section className="mb-[9px] grid grid-cols-2 gap-[8px] sm:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          title="Cash Inflow"
          href={base + "/transactions?tab=inflows&range=" + encodeURIComponent(dateRange)}
          value={currency(income)}
          badge="Recorded"
          icon="wallet"
          note={comparison(income, prior.income)}
          tone="bg-emerald-500/20 text-emerald-300"
        />
        <MetricCard
          title="Cash Outflow"
          href={base + "/transactions?tab=outflows&range=" + encodeURIComponent(dateRange)}
          value={currency(outgoing)}
          badge="Recorded"
          icon="expense"
          note={comparison(outgoing, prior.outgoing)}
          tone="bg-violet-500/20 text-violet-300"
        />
        <MetricCard
          title="Cash Balance"
          href={base + "/accounts"}
          value={currency(balance)}
          badge="Current"
          icon="bank"
          note="Bank • Recorded balance"
          tone="bg-blue-500/20 text-blue-300"
        />
        <MetricCard
          title="Receivables"
          href={base + "/collections"}
          value={currency(open)}
          badge="Open"
          icon="invoice"
          note="Invoice • Owed by customers"
          tone="bg-amber-500/20 text-amber-200"
        />
        <MetricCard
          title="Unpaid reimbursements"
          href={base + "/expenses?tab=unpaid"}
          value={currency(payables)}
          badge="Due"
          icon="debit"
          note="Approved reimbursable expenses"
          tone="bg-orange-500/20 text-orange-200"
        />
        <MetricCard
          title="Pending Approvals"
          href={base + "/expenses?tab=pending"}
          value={String(pendingCount)}
          badge="Review"
          icon="review"
          note="Awaiting approval"
          tone="bg-yellow-500/20 text-yellow-200"
        />
      </section>

      <div className="grid gap-[9px] xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
        <section className="rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] p-[10px] shadow-lg">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold">Income vs Expenses</h2>
              <p className="text-[10px] text-white/65">
                Monthly financial performance · {dateRange}
              </p>
            </div>
          </div>
          <div className="mt-1">
            <svg
              viewBox="0 0 450 240"
              preserveAspectRatio="none"
              className="h-[210px] w-full overflow-visible sm:h-[235px]"
              role="img"
              aria-label={`Recorded cash inflow and outflow, ${dateRange}`}
            >
              <defs>
                <linearGradient id="incomeFill" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#32d59d" stopOpacity=".72" />
                  <stop offset="1" stopColor="#32d59d" stopOpacity=".03" />
                </linearGradient>
                <linearGradient id="expenseFill" x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor="#a36ce8" stopOpacity=".72" />
                  <stop offset="1" stopColor="#a36ce8" stopOpacity=".04" />
                </linearGradient>
              </defs>
              {[40, 85, 130, 175, 220].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="450"
                  y2={y}
                  stroke="#ffffff"
                  strokeOpacity=".08"
                />
              ))}
              <path
                key={`income-${dateRange}`}
                d={`${chart.income} L450 220 L0 220 Z`}
                fill="url(#incomeFill)"
                className="finance-area finance-income"
              />
              <path
                key={`expense-${dateRange}`}
                d={`${chart.expenses} L450 220 L0 220 Z`}
                fill="url(#expenseFill)"
                className="finance-area finance-expenses"
              />
              <path
                key={`income-line-${dateRange}`}
                d={chart.income}
                fill="none"
                stroke="#47d4a3"
                strokeWidth="2"
                className="finance-line"
              />
              <path
                key={`expense-line-${dateRange}`}
                d={chart.expenses}
                fill="none"
                stroke="#a97aec"
                strokeWidth="2"
                className="finance-line"
              />
            </svg>
            <div className="-mt-1 flex justify-between px-2 text-[9px] text-white/65">
              {chart.labels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-end gap-3 text-[9px] text-white/70">
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-emerald-400" />
              Income
            </span>
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-violet-400" />
              Expenses
            </span>
          </div>
        </section>

        <section className="rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] p-[10px] shadow-lg">
          <h2 className="mb-2 text-[14px] font-semibold">
            Financial Operations
          </h2>
          <div className="overflow-hidden rounded-[8px] border border-white/[.12]">
            <h3 className="border-b border-white/[.1] bg-white/[.035] px-2.5 py-2 text-[12px] font-semibold">
              Pending Expense Approvals{" "}
              <span className="ml-1 text-white/50">({pendingCount})</span>
            </h3>
            <Link href={base + "/expenses?tab=pending"} className="block px-3 py-3 text-sm text-emerald-300 underline">
              Review expense submissions
            </Link>
          </div>
          <div className="mt-2 rounded-[8px] border border-white/[.12] px-2.5 py-2">
            <h3 className="text-[12px] font-semibold">Cash Flow Overview</h3>
            <p className="mt-1 text-[10px] text-white/75">
              In <span className="text-emerald-300">{currency(income)}</span> Out <span className="text-rose-300">{currency(outgoing)}</span> Net {currency(netMovement)} · Current balance {currency(balance)}
            </p>
            <p className="mt-1 text-[10px] text-white/65">Invoices issued in period · {currency(invoiced)}</p>
          </div>
        </section>

        <section className="rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] p-[10px] shadow-lg">
          <h2 className="mb-2 text-[14px] font-semibold">
            Outstanding Receivables &amp; Recent Transactions
          </h2>
          <div className="rounded-[8px] border border-white/[.12] p-2.5">
            <p className="text-[10px]">
              <strong>Total Receivables: {currency(open)}</strong>{" "}<span className="text-white/70">{invoices.filter((invoice) => invoiceBalance(invoice) > 0).length} open invoices</span>
            </p>
            <div className="mt-2 flex h-[13px] overflow-hidden rounded-full bg-white/10">
              <span className="w-full bg-[#31c995]" style={{ opacity: open ? 1 : 0 }} />
            </div>
          </div>
          <ol className="mt-2 divide-y divide-white/[.1]">
            {periodTransactions.slice(0, 4).map((item) => ({ title: item.description, id: item.reference || item.id, value: currency(item.amount), positive: item.kind === "Income" })).map((row, index) => (
              <li
                key={row.id}
                className="grid grid-cols-[minmax(0,1fr)_54px_68px] items-center gap-2 py-2.5 text-[11px]"
              >
                <span className="truncate text-white/90">
                  {index + 1})&nbsp; {row.title}
                </span>
                <span className="text-[10px] text-white/75">{row.id}</span>
                <strong
                  className={`text-right ${row.positive ? "text-emerald-300" : "text-rose-300"}`}
                >
                  {row.value}
                </strong>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] p-[10px] shadow-lg">
          <h2 className="mb-2 text-[14px] font-semibold">
            Expense Breakdown &amp; Reconciliation
          </h2>
          <div className="rounded-[8px] border border-white/[.12] p-2.5">
            <h3 className="text-[11px] font-semibold">Expense Breakdown</h3>
            <div className="mt-2 flex items-center justify-around gap-3">
              <div
                className="grid h-[116px] w-[116px] shrink-0 place-items-center rounded-full"
                style={{
                  background:
                    breakdown.length ? "conic-gradient(" + breakdown.map((row) => row.segment).join(", ") + ")" : "#272a29",
                }}
              >
                <div className="h-[59px] w-[59px] rounded-full bg-[#151818]" />
              </div>
              <div className="space-y-1 text-[10px]">
                {breakdown.map(({ name: label, percent, color }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <i
                      className="h-2 w-2 rounded-sm"
                      style={{ backgroundColor: color }}
                    />
                    <span className="w-[96px]">{label}</span>
                    <strong>{Math.round(percent)}%</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px]">
              <strong>Account Reconciliation</strong>
              <span className="text-emerald-300">
                {Math.round(matchedPercent)}%
              </span>
            </div>
            <div className="mt-1 h-[7px] overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2cc891] to-[#49d29e] transition-all duration-700"
                style={{ width: `${matchedPercent}%` }}
              />
            </div>
            <p className="mt-1 text-[10px] text-white/70">
              {reconciled} / {entries.length} Matched ({Math.round(matchedPercent)}
              %) • {entries.length - reconciled} Unmatched Entries
            </p>
            <button
              data-workspace-button="secondary"
              type="button"
              onClick={() => router.push("/" + encodeURIComponent(orgSlug) + "/finance/reconciliation")}
              className="mt-1.5 h-[27px] w-full rounded-[6px] border border-white/[.14] text-[10px] hover:border-emerald-400/40 hover:bg-emerald-500/10"
            >
              Review Reconciliation
            </button>
          </div>
        </section>
      </div>
      <style jsx global>{`
        @keyframes finance-draw {
          from {
            stroke-dashoffset: 1000;
          }
          to {
            stroke-dashoffset: 0;
          }
        }
        @keyframes finance-rise {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .finance-line {
          stroke-dasharray: 1000;
          stroke-dashoffset: 1000;
          animation: finance-draw 1.35s ease-out forwards;
        }
        .finance-area {
          transform-origin: bottom;
          animation: finance-rise 0.85s ease-out both;
        }
        .finance-expenses {
          animation-delay: 0.12s;
        }
        @media (prefers-reduced-motion: reduce) {
          .finance-line,
          .finance-area {
            animation: none;
            stroke-dashoffset: 0;
            opacity: 1;
          }
        }
      `}</style>
    </main>
  );
}
