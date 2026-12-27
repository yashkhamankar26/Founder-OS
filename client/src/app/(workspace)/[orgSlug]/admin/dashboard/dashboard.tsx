"use client";

import { cashSeries, useWorkspaceFinance } from "@/lib/workspace-finance";
import { getAccount } from "@/lib/workspace-state";
import { WorkspaceRoleBadge } from "@/components/layouts/workspace-role-badge";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  initialCustomers,
  readCustomers,
  subscribeToCustomers,
} from "../../owner/customers/customer-store";
import {
  initialExpenses,
  readExpenses,
  subscribeToExpenses,
} from "../../owner/expenses/expense-store";
import {
  readInvoices,
  subscribeToInvoices,
  type StoredInvoice,
} from "../../owner/invoices/invoice-store";
import { initialTeam, readTeam, subscribeToTeam } from "../../owner/team-store";
import {
  DashboardIcon,
  useAdminShell,
  type DashboardIconName,
} from "../admin-shell";
const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;
const initialInvoices: StoredInvoice[] = [
  {
    id: "INV-1042",
    client: "TechNova Solutions",
    issueDate: "2024-01-15",
    dueDate: "2024-02-15",
    amount: 250000,
    status: "Paid",
  },
  {
    id: "INV-1041",
    client: "Digital Growth Co.",
    issueDate: "2023-12-20",
    dueDate: "2024-01-20",
    amount: 180000,
    status: "Overdue",
  },
  {
    id: "INV-1040",
    client: "Creative Minds Pvt. Ltd.",
    issueDate: "2024-01-10",
    dueDate: "2024-02-10",
    amount: 120000,
    status: "Pending",
  },
  {
    id: "INV-1039",
    client: "Apex Retail India",
    issueDate: "2024-01-18",
    dueDate: "2024-02-18",
    amount: 90000,
    status: "Overdue",
  },
];

function Trend({
  color = "#49d29a",
  reverse = false,
}: {
  color?: string;
  reverse?: boolean;
}) {
  const d = reverse
    ? "M2 12 C13 5 16 17 27 10 S43 19 54 8 S70 18 82 7 S99 13 118 3"
    : "M2 15 C12 14 15 5 27 9 S40 13 51 5 S68 14 78 6 S96 12 106 4 S112 7 118 1";
  return (
    <svg
      viewBox="0 0 120 30"
      className="h-[30px] w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`spark-${color.replace("#", "")}`}
          x1="0"
          x2="0"
          y1="0"
          y2="1"
        >
          <stop stopColor={color} stopOpacity=".35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${d} L118 30 L2 30Z`}
        fill={`url(#spark-${color.replace("#", "")})`}
      />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        className="admin-spark"
      />
    </svg>
  );
}

function ActivityChart({ period }: { period: string }) {
  const { transactions } = useWorkspaceFinance();
  const rows = cashSeries(transactions, ({ "1M": 30, "3M": 90, "6M": 180, "1Y": 365 })[period] || 30);
  const maximum = Math.max(1, ...rows.flatMap((row) => [row.income, row.expenses]));
  const path = (key: "income" | "expenses") => rows.map((row, index) => (index ? "L" : "M") + (1 + index * 103.6) + " " + (235 - row[key] / maximum * 210)).join(" ");
  const revenue = path("income");
  const outflow = path("expenses");
  return (
    <div className="mt-3 h-[234px] min-w-[340px] flex-1">
      <svg
        viewBox="0 0 520 240"
        preserveAspectRatio="none"
        className="h-full w-full"
        role="img"
        aria-label="Cash received and paid by period"
      >
        <defs>
          <linearGradient id="admin-green-area" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#32d5a0" stopOpacity=".58" />
            <stop offset="1" stopColor="#32d5a0" stopOpacity=".06" />
          </linearGradient>
          <linearGradient id="admin-purple-area" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#9470ed" stopOpacity=".55" />
            <stop offset="1" stopColor="#9470ed" stopOpacity=".06" />
          </linearGradient>
        </defs>
        {[35, 75, 115, 155, 195, 235].map((y) => (
          <line
            key={y}
            x1="1"
            x2="519"
            y1={y}
            y2={y}
            stroke="white"
            strokeOpacity=".13"
            strokeDasharray="4 4"
          />
        ))}
        {[1, 105, 209, 313, 417, 519].map((x) => (
          <line
            key={x}
            x1={x}
            x2={x}
            y1="1"
            y2="235"
            stroke="white"
            strokeOpacity=".09"
          />
        ))}
        <path
          d={revenue + " L519 235 L1 235Z"}
          fill="url(#admin-green-area)"
          className="admin-chart-area"
        />
        <path
          d={outflow + " L519 235 L1 235Z"}
          fill="url(#admin-purple-area)"
          className="admin-chart-area admin-chart-delay"
        />
        <path
          d={revenue}
          fill="none"
          stroke="#51d9aa"
          strokeWidth="2"
          className="admin-chart-line"
        />
        <path
          d={outflow}
          fill="none"
          stroke="#a18af5"
          strokeWidth="2"
          className="admin-chart-line admin-chart-delay"
        />
      </svg>
      <div className="flex justify-between pt-1 text-[10px] text-white/65">
        {rows.map(({ label: m }) => (
          <span key={m}>{m}</span>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const params = useParams<{ orgSlug: string }>();
  const slug = params.orgSlug || "TechNova Solutions";
  const base = `/${encodeURIComponent(slug)}/admin`;
  const { query } = useAdminShell();
  const customers = useSyncExternalStore(
    subscribeToCustomers,
    () => readCustomers(initialCustomers),
    () => initialCustomers,
  );
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    () => readExpenses(initialExpenses),
    () => initialExpenses,
  );
  const invoices = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoices(initialInvoices),
    () => initialInvoices,
  );
  const team = useSyncExternalStore(
    subscribeToTeam,
    readTeam,
    () => initialTeam,
  );
  const [period, setPeriod] = useState("1M");
  const filteredCustomers = useMemo(
    () =>
      customers.filter((c) =>
        `${c.company} ${c.email}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [customers, query],
  );
  const recentExpenses = expenses.slice(0, 3);
  const activeCustomers = customers.filter((c) => c.status === "Active").length;
  const overdueInvoices = invoices.filter((i) => i.status === "Overdue").length;
  const pendingExpenses = expenses.filter((e) => e.status === "Pending").length;
  const pendingMembers = team.filter((m) => m.status === "Pending").length;
  const newCustomerCount = customers.length;
  const stats: {
    label: string;
    value: number;
    note: string;
    icon: DashboardIconName;
    color: string;
  }[] = [
    {
      label: "Active Customers",
      value: activeCustomers,
      note: "Active records",
      icon: "customers",
      color: "green",
    },
    {
      label: "Open Invoices",
      value: invoices.filter((invoice) => invoice.status === "Pending" || invoice.status === "Overdue").length,
      note: `${overdueInvoices} overdue`,
      icon: "invoices",
      color: "blue",
    },
    {
      label: "Pending Expenses",
      value: pendingExpenses,
      note: `${pendingExpenses} awaiting review`,
      icon: "expenses",
      color: "amber",
    },
    {
      label: "Team Members",
      value: team.length,
      note: "Workspace membership",
      icon: "team",
      color: "purple",
    },
    {
      label: "Pending Activities",
      value: pendingExpenses + pendingMembers,
      note: "Require attention",
      icon: "notifications",
      color: "gold",
    },
    {
      label: "New Customers",
      value: newCustomerCount,
      note: "This month",
      icon: "customers",
      color: "green",
    },
  ];
  const palette: Record<string, string> = {
    green:
      "border-[#42c79c]/60 bg-gradient-to-br from-[#126b54]/80 to-[#154b40]/90",
    blue: "border-[#5798ec]/60 bg-gradient-to-br from-[#1a4e86]/85 to-[#17365e]/90",
    amber:
      "border-[#db9e39]/70 bg-gradient-to-br from-[#81520e]/90 to-[#5a390d]/95",
    purple:
      "border-[#9270df]/70 bg-gradient-to-br from-[#55368a]/90 to-[#3c2966]/95",
    gold: "border-[#dca546]/70 bg-gradient-to-br from-[#765010]/90 to-[#553a0d]/95",
  };
  const badgeColors: Record<string, string> = {
    green: "bg-[#20b879]/50",
    blue: "bg-[#3589e5]/55",
    amber: "bg-[#d99224]/55",
    purple: "bg-[#8653d5]/60",
    gold: "bg-[#bd8218]/55",
  };
  const quickLink = (
    label: string,
    href: string,
    iconName: DashboardIconName,
  ) => (
    <Link
      data-workspace-button="secondary"
      href={href}
      key={label}
      className="inline-flex items-center gap-1 rounded-md border border-white/[.13] bg-white/[.04] px-2 py-1 text-[11px] hover:bg-white/[.1]"
    >
      <DashboardIcon
        name={iconName}
        className="h-3.5 w-3.5 shrink-0 text-white/65"
      />
      {label}
    </Link>
  );

  return (
    <>
      <style>{`@keyframes admin-draw{from{stroke-dashoffset:900}to{stroke-dashoffset:0}}@keyframes admin-fill{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}@keyframes admin-pulse{0%,100%{opacity:.65}50%{opacity:1}}.admin-chart-line{stroke-dasharray:900;stroke-dashoffset:0;animation:admin-draw 1.8s ease-out both}.admin-chart-delay{animation-delay:.15s}.admin-chart-area{transform-origin:bottom;animation:admin-fill 1.2s ease-out both}.admin-spark{stroke-dasharray:200;animation:admin-draw 1.5s ease-out both}@media(prefers-reduced-motion:reduce){.admin-chart-line,.admin-chart-area,.admin-spark{animation:none}}`}</style>
      <div className="w-full min-w-0 px-3 pb-4 pt-2.5 sm:px-3.5">
          <div className="mb-2 flex items-end justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[20px] font-bold leading-tight">
                  Good morning, {getAccount()?.user.name ?? "Admin"}!
                </h1>
                <WorkspaceRoleBadge />
              </div>
              <p className="mt-0.5 text-[12px] text-white/70">
                Here&apos;s what&apos;s happening with your business operations today.
              </p>
            </div>
            <select
              aria-label="Date range"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-md border border-white/[.12] bg-[#1b1c1c] px-2 py-1 text-[11px] outline-none"
            >
              <option value="1M">Last 30 Days</option>
              <option value="3M">Last 90 Days</option>
              <option value="6M">Last 6 Months</option>
              <option value="1Y">Last 12 Months</option>
            </select>
          </div>
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {stats.map((stat, i) => (
              <article
                key={stat.label}
                className={`relative min-h-[88px] overflow-hidden rounded-[9px] border p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.05)] ${palette[stat.color]}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <p className="truncate text-[12px] font-medium">
                    {stat.label}
                  </p>
                  <span
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] ${badgeColors[stat.color]}`}
                  >
                    <DashboardIcon
                      name={stat.icon}
                      className="h-4 w-4 text-white/90"
                    />
                  </span>
                </div>
                <p className="mt-0.5 text-[25px] font-semibold leading-none">
                  {stat.value}
                </p>
                <p className="mt-1 text-[11px] text-white/85">{stat.note}</p>
                <span className="pointer-events-none absolute bottom-1 right-2 w-[62px] opacity-60">
                  <Trend
                    color={
                      i === 1
                        ? "#72b5ff"
                        : i === 2 || i === 4
                          ? "#ffc35d"
                          : i === 3
                            ? "#c89bff"
                            : "#50d9a6"
                    }
                    reverse={i === 2 || i === 4}
                  />
                </span>
              </article>
            ))}
          </section>
          <section className="mt-2 grid gap-2 xl:grid-cols-[1.25fr_1fr]">
            <article className="min-w-0 rounded-[9px] border border-white/[.1] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold">
                    Customer Activity Overview
                  </h2>
                  <p className="text-[12px] text-white/70">
                    Track customer additions and engagement.
                  </p>
                </div>
                <div className="flex rounded-md border border-white/[.1] bg-black/20 p-0.5">
                  {["1M", "3M", "6M", "1Y"].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPeriod(p)}
                      className={`rounded px-1.5 py-0.5 text-[10px] ${period === p ? "bg-white/[.12] text-white" : "text-white/60 hover:text-white"}`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex gap-3 text-[11px]">
                <span className="flex items-center gap-1">
                  <i className="h-2.5 w-2.5 rounded-sm bg-[#32d5a0]" />
                  New Customers
                </span>
                <span className="flex items-center gap-1">
                  <i className="h-2.5 w-2.5 rounded-sm bg-[#9470ed]" />
                  Active Customers
                </span>
              </div>
              <div className="flex overflow-x-auto">
                <ActivityChart period={period} />
              </div>
            </article>
            <article className="rounded-[9px] border border-white/[.1] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5">
              <h2 className="text-[14px] font-semibold">Business Alerts</h2>
              <ul className="mt-8">
                {[
                  {
                    title: "Overdue Invoices",
                    detail: `${overdueInvoices} invoices overdue · Follow-up required`,
                    icon: (
                      <DashboardIcon
                        name="invoices"
                        className="h-4 w-4 text-current"
                      />
                    ),
                    color: "text-red-300 bg-red-500/20",
                    href: `${base}/invoices`,
                    action: "View Invoices",
                  },
                  {
                    title: "Pending Expenses",
                    detail: `${pendingExpenses} expense records awaiting review`,
                    icon: (
                      <DashboardIcon
                        name="alertTriangle"
                        className="h-4 w-4 text-current"
                      />
                    ),
                    color: "text-amber-200 bg-amber-500/20",
                    href: `${base}/expenses`,
                    action: "Review Expenses",
                  },
                  {
                    title: "Customer Follow-up",
                    detail: `${customers.filter((c) => c.outstanding > 0).length || 4} customers require follow-up`,
                    icon: (
                      <DashboardIcon
                        name="customers"
                        className="h-4 w-4 text-current"
                      />
                    ),
                    color: "text-sky-200 bg-sky-500/20",
                    href: `${base}/customers`,
                    action: "View Customers",
                  },
                  {
                    title: "Team Invitations",
                    detail: `${pendingMembers} invitations pending`,
                    icon: (
                      <DashboardIcon
                        name="team"
                        className="h-4 w-4 text-current"
                      />
                    ),
                    color: "text-purple-200 bg-purple-500/20",
                    href: `${base}/team`,
                    action: "Manage Team",
                  },
                ].map((alert) => (
                  <li
                    key={alert.title}
                    className="flex items-center gap-2 border-b border-white/[.09] py-1.5"
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${alert.color}`}
                    >
                      {alert.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-medium">{alert.title}</p>
                      <p className="truncate text-[11px] text-white/70">
                        {alert.detail}
                      </p>
                    </div>
                    <Link
                      data-workspace-button="secondary"
                      href={alert.href}
                      className="shrink-0 rounded-md border border-white/[.13] px-2 py-1 text-[10px] hover:bg-white/[.07]"
                    >
                      {alert.action}
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          </section>
          <section className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr]">
            <article className="rounded-[9px] border border-white/[.1] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold">Recent Customers</h2>
                <Link
                  href={`${base}/customers`}
                  className="text-[11px] text-blue-300 hover:text-blue-200"
                >
                  View All
                </Link>
              </div>
              <div className="mt-3">
                {filteredCustomers.slice(0, 4).map((c, i) => (
                  <Link
                    href={`${base}/customers`}
                    key={c.id}
                    className="flex items-center gap-2 border-b border-white/[.09] py-2"
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${i === 2 ? "bg-amber-700/50" : "bg-emerald-700/50"}`}
                    >
                      {c.company.slice(0, 1)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[12px]">{c.company}</b>
                      <small className="block truncate text-[11px] text-white/65">
                        {c.email}
                      </small>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${c.status === "Active" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-200"}`}
                    >
                      {c.status}
                    </span>
                  </Link>
                ))}
                {filteredCustomers.length === 0 && (
                  <p className="py-4 text-[12px] text-white/55">
                    No customers found.
                  </p>
                )}
              </div>
            </article>
            <article className="rounded-[9px] border border-white/[.1] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5">
              <h2 className="text-[14px] font-semibold">
                Recent Expense Submissions
              </h2>
              <div className="mt-3">
                {recentExpenses.map((e) => (
                  <Link
                    href={`${base}/expenses`}
                    key={e.id}
                    className="block border-b border-white/[.09] py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className="truncate text-[12px]">
                        {e.vendor || e.description}
                      </b>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${e.status === "Approved" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-200"}`}
                      >
                        {e.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[16px] font-semibold">
                      {money(e.amount)}
                    </p>
                    <small className="text-[11px] text-white/65">
                      {e.submittedBy?.split(" • ")[0] || "Team member"}
                    </small>
                  </Link>
                ))}
                {recentExpenses.length === 0 && (
                  <p className="py-4 text-[12px] text-white/55">
                    No expense submissions yet.
                  </p>
                )}
              </div>
            </article>
            <article className="rounded-[9px] border border-white/[.1] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5">
              <h2 className="text-[14px] font-semibold">
                Team Members &amp; Activity
              </h2>
              <p className="mt-3 text-[12px]">Quick Actions</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {quickLink(
                  "Add Customer",
                  `${base}/customers`,
                  "userPlus",
                )}
                {quickLink("Add Expense", `${base}/expenses`, "receipt")}
                {quickLink("View Invoices", `${base}/invoices`, "invoices")}
                {quickLink(
                  "Invite Member",
                  `${base}/team/invite`,
                  "userPlus",
                )}
              </div>
              <div className="mt-3 max-h-[188px] overflow-y-auto">
                {team.slice(0, 4).map((m, i) => (
                  <div key={m.id} className="flex items-center gap-2 py-1.5">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-full ${["bg-sky-700", "bg-emerald-700", "bg-amber-700", "bg-violet-700"][i % 4]}`}
                    >
                      {m.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </span>
                    <div>
                      <b className="block text-[12px]">{m.name}</b>
                      <small className="text-[11px] text-white/65">
                        {m.department}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </article>
          </section>
      </div>
    </>
  );
}
