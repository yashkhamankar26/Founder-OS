"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { expenseReceiptHref } from "@/lib/expense-receipt";
import { useParams, useRouter } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  readExpenses,
  saveExpenses,
  subscribeToExpenses,
  type ExpenseStatus,
  type StoredExpense,
} from "./expense-store";

const categories = [
  "Cloud & Hosting",
  "Software",
  "Payroll",
  "Marketing",
  "Operations",
  "Travel",
  "Other",
];
const methods = ["Corporate Card", "NEFT", "UPI", "Bank Transfer", "Cash"];
const formatINR = (amount: number) =>
  `₹${Math.round(amount).toLocaleString("en-IN")}`;
const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
const fieldClass =
  "mt-1.5 h-10 w-full rounded-lg border border-white/[0.12] bg-[#171818] px-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#31bd79]";
const selectFieldClass =
  "h-10 w-full appearance-none rounded-lg border border-white/[0.12] bg-[#171818] py-0 pl-3 pr-9 text-sm text-white outline-none transition focus:border-[#31bd79]";
const categoryStyles: Record<string, string> = {
  "Cloud & Hosting": "bg-[#245181] text-[#b9dcff]",
  Software: "bg-[#245181] text-[#b9dcff]",
  Payroll: "bg-[#52338f] text-[#ddc5ff]",
  Marketing: "bg-[#624817] text-[#f4d079]",
  Operations: "bg-[#45545b] text-[#d6e3e8]",
  Travel: "bg-[#624817] text-[#f4d079]",
  Other: "bg-[#414344] text-white/80",
};
const statusStyles: Record<ExpenseStatus, string> = {
  Approved: "bg-[#1d5236] text-[#78d59b]",
  Pending: "bg-[#624817] text-[#f4d079]",
  Rejected: "bg-[#5a2928] text-[#f28b84]",
};

const emptyExpenses: StoredExpense[] = [];
const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const cloudSoftwareCategories = [
  "Cloud & Hosting",
  "Cloud & Infrastructure",
  "Software",
  "Software & Cloud",
  "Software & SaaS",
];
const isCloudSoftware = ({ category }: StoredExpense) => cloudSoftwareCategories.includes(category);
const isPayroll = ({ category }: StoredExpense) =>
  category === "Payroll" || category === "Contractors" || category === "Payroll & Contractors";
const isPending = ({ status }: StoredExpense) => status === "Pending";

type MonthlyAmount = { month: string; label: string; amount: number };

function getTrendMonths(expenses: StoredExpense[]) {
  let latestMonth = "";
  for (const expense of expenses) {
    const month = expense.date.slice(0, 7);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month > latestMonth) {
      latestMonth = month;
    }
  }
  if (!latestMonth) return [];

  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(`${latestMonth}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + index - 5);
    return { month: date.toISOString().slice(0, 7), label: monthFormatter.format(date) };
  });
}

function summarizeExpenses(expenses: StoredExpense[], months: Omit<MonthlyAmount, "amount">[]) {
  const amounts = new Map<string, number>();
  let total = 0;
  for (const expense of expenses) {
    const month = expense.date.slice(0, 7);
    amounts.set(month, (amounts.get(month) ?? 0) + expense.amount);
    total += expense.amount;
  }
  return {
    total,
    series: months.map((month) => ({ ...month, amount: amounts.get(month.month) ?? 0 })),
  };
}

function monthlyChange(series: MonthlyAmount[]) {
  const latest = series.at(-1)?.amount ?? 0;
  const previous = series.at(-2)?.amount ?? 0;
  if (previous === 0) return latest > 0 ? "New spend" : "—";
  const change = Math.round(((latest - previous) / previous) * 1000) / 10;
  return `${change > 0 ? "+" : ""}${change}%`;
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

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-[14px] w-[14px] shrink-0"
      fill="none"
    >
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="m10.5 10.5 3 3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-[14px] w-[14px] shrink-0"
      fill="none"
    >
      <path
        d="M8 3v10M3 8h10"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
    >
      <path
        d="m4 4 8 8m0-8-8 8"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function Sparkline({
  color,
  fill,
  series,
  index,
}: {
  color: string;
  fill: string;
  series: MonthlyAmount[];
  index: number;
}) {
  if (series.length === 0) {
    return <span className="shrink-0 self-end text-[10px] text-white/55">No trend data</span>;
  }

  const peak = Math.max(1, ...series.map(({ amount }) => amount));
  const points = series.map((entry, position) => ({
    ...entry,
    x: 2 + (position * 106) / (series.length - 1),
    y: 40 - (entry.amount / peak) * 34,
  }));
  const path = points
    .map(({ x, y }, position) => `${position === 0 ? "M" : "L"}${x} ${y}`)
    .join(" ");
  const animationKey = series.map(({ month, amount }) => `${month}:${amount}`).join(",");

  return (
    <svg
      key={animationKey}
      viewBox="0 0 110 44"
      preserveAspectRatio="none"
      className="h-[42px] w-[104px] shrink-0 self-end"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".38" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${path} L108 40 L2 40 Z`}
        fill={`url(#${fill})`}
        className="expense-chart-fill"
        style={{ animationDelay: `${index * 110}ms` }}
      />
      <path
        d={path}
        pathLength={1}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="expense-chart-line"
        style={{ animationDelay: `${index * 110}ms` }}
      />
      {points.map(({ month, label, amount, x, y }, position) => {
        const previous = points[position - 1];
        const next = points[position + 1];
        const left = previous ? (previous.x + x) / 2 : 0;
        const right = next ? (x + next.x) / 2 : 110;
        return (
          <g key={month} className="group/point">
            <rect x={left} y="0" width={right - left} height="44" fill="transparent">
              <title>{`${label} · ${formatINR(amount)}`}</title>
            </rect>
            <circle cx={x} cy={y} r="2" fill={color} className="pointer-events-none opacity-0 group-hover/point:opacity-100" />
          </g>
        );
      })}
    </svg>
  );
}

function SummaryCard({
  title,
  value,
  tag,
  tagClass,
  note,
  secondNote,
  color,
  fill,
  series,
  index,
  active,
  onClick,
}: {
  title: string;
  value: string;
  tag: string;
  tagClass: string;
  note: string;
  secondNote?: string;
  color: string;
  fill: string;
  series: MonthlyAmount[];
  index: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-describedby={series.length ? `${fill}-trend` : undefined}
      onClick={onClick}
      className={`group flex min-h-[102px] w-full cursor-pointer items-center justify-between gap-2 rounded-[11px] border bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[12px] py-[10px] text-left shadow-[0_5px_18px_rgba(0,0,0,0.16)] transition hover:border-white/25 hover:bg-white/[0.025] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b] ${active ? "border-[#31bd79]/70 ring-1 ring-[#31bd79]/25" : "border-white/[0.1]"}`}
    >
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          <span className="whitespace-nowrap text-[12px] font-medium">{title}</span>
          <span
            className={`rounded-full px-[7px] py-[3px] text-[10px] ${tagClass}`}
          >
            {tag}
          </span>
        </span>
        <span className="mt-[6px] block whitespace-nowrap text-[22px] font-bold leading-6 tracking-[-0.03em]">
          {value}
        </span>
        <span className="mt-[4px] block whitespace-nowrap text-[11px] text-white/65">
          {note}
        </span>
        {secondNote && (
          <span className="mt-[3px] block whitespace-nowrap text-[10px] text-white/55">
            {secondNote}
          </span>
        )}
      </span>
      <Sparkline color={color} fill={fill} series={series} index={index} />
      {series.length > 0 && (
        <span id={`${fill}-trend`} className="sr-only">
          {`Monthly amounts. ${series.map(({ label, amount }) => `${label}: ${formatINR(amount)}`).join(", ")}.`}
        </span>
      )}
    </button>
  );
}

function ExpenseForm({
  expense,
  onClose,
  onSave,
}: {
  expense?: StoredExpense;
  onClose: () => void;
  onSave: (value: Omit<StoredExpense, "id">, id?: string) => void;
}) {
  const [description, setDescription] = useState(expense?.description ?? "");
  const [vendor, setVendor] = useState(expense?.vendor ?? "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [category, setCategory] = useState(
    expense?.category ?? "Cloud & Hosting",
  );
  const [method, setMethod] = useState(expense?.method ?? "Corporate Card");
  const [date, setDate] = useState(
    expense?.date ?? new Date().toISOString().slice(0, 10),
  );
  const [status, setStatus] = useState<ExpenseStatus>(
    expense?.status ?? "Pending",
  );
  const [recurring, setRecurring] = useState(expense?.recurring ?? false);
  const [reimbursable, setReimbursable] = useState(
    expense?.reimbursable ?? false,
  );
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedAmount = Number(amount);
    if (
      !description.trim() ||
      !date ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setError("Enter a description, date, and amount greater than zero.");
      return;
    }
    onSave(
      {
        description: description.trim(),
        vendor: vendor.trim(),
        amount: Math.round(parsedAmount),
        category,
        method,
        date,
        status,
        recurring,
        reimbursable,
        notes: notes.trim(),
      },
      expense?.id,
    );
  }

  const labelClass = "block text-xs font-medium text-white/70";
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="my-auto w-full max-w-[610px] rounded-xl border border-white/10 bg-[#1b1c1c] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold">
              {expense ? `Edit Expense #${expense.id}` : "Add Expense"}
            </h2>
            <p className="mt-1 text-xs text-white/55">
              Record and categorize a business expense.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close form"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Description
            <input
              required
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="e.g. Cloud hosting"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Vendor
            <input
              value={vendor}
              onChange={(event) => setVendor(event.target.value)}
              placeholder="Vendor or merchant"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Amount (INR)
            <input
              required
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0"
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Category
            <div className="relative mt-1.5">
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className={selectFieldClass}
              >
                {categories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </label>
          <label className={labelClass}>
            Payment Method
            <div className="relative mt-1.5">
              <select
                value={method}
                onChange={(event) => setMethod(event.target.value)}
                className={selectFieldClass}
              >
                {methods.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </label>
          <label className={labelClass}>
            Date
            <input
              required
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className={labelClass}>
            Approval Status
            <div className="relative mt-1.5">
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ExpenseStatus)
                }
                className={selectFieldClass}
              >
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
              </select>
              <SelectChevron />
            </div>
          </label>
          <div className="flex flex-wrap items-end gap-4 pb-1 text-xs text-white/75">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={recurring}
                onChange={(event) => setRecurring(event.target.checked)}
                className="accent-[#20ad83]"
              />
              Recurring
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={reimbursable}
                onChange={(event) => setReimbursable(event.target.checked)}
                className="accent-[#20ad83]"
              />
              Reimbursable
            </label>
          </div>
          <label className={`${labelClass} sm:col-span-2`}>
            Notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              placeholder="Optional notes"
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#171818] px-3 py-2 text-sm text-white outline-none focus:border-[#31bd79]"
            />
          </label>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-200"
          >
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-white/70 hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#20ad83] px-4 py-2 text-sm font-medium hover:bg-[#2cc995]"
          >
            {expense ? "Save Changes" : "Add Expense"}
          </button>
        </div>
      </form>
    </div>
  );
}

function IconButton({
  label,
  children,
  onClick,
  href,
}: {
  label: string;
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const className = "flex h-[31px] w-[36px] shrink-0 items-center justify-center rounded-[7px] border border-white/[0.12] text-white/65 transition hover:border-white/25 hover:bg-white/[0.06] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]";
  if (href) return <Link href={href} aria-label={label} title={label} className={className}>{children}</Link>;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={className}
    >
      {children}
    </button>
  );
}

export default function OwnerExpensesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const expenseBase = `/${encodeURIComponent(orgSlug)}/owner/expenses`;
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    readExpenses,
    () => emptyExpenses,
  );
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dateFilter, setDateFilter] = useState("Any time");
  const [metricFilter, setMetricFilter] = useState<"cloud-software" | "payroll" | null>(null);
  const [formExpense, setFormExpense] = useState<
    StoredExpense | null | undefined
  >(undefined);
  const [deleteExpense, setDeleteExpense] = useState<StoredExpense | null>(
    null,
  );
  const [pendingReviewId, setPendingReviewId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const months = getTrendMonths(expenses);
    const pending = expenses.filter(isPending);
    return {
      all: summarizeExpenses(expenses, months),
      cloudSoftware: summarizeExpenses(expenses.filter(isCloudSoftware), months),
      payroll: summarizeExpenses(expenses.filter(isPayroll), months),
      pending: summarizeExpenses(pending, months),
      pendingCount: pending.length,
    };
  }, [expenses]);
  const expenseShare = (amount: number) => metrics.all.total
    ? `${Math.round((amount / metrics.all.total) * 100)}%`
    : "0%";

  const visibleExpenses = useMemo(
    () =>
      expenses.filter((expense) => {
        const query = `${search} ${tableSearch}`.trim().toLowerCase();
        const matchesSearch =
          !query ||
          `${expense.id} ${expense.description} ${expense.vendor ?? ""} ${expense.category}`
            .toLowerCase()
            .includes(query);
        const matchesMetric =
          metricFilter === null ||
          (metricFilter === "cloud-software" && isCloudSoftware(expense)) ||
          (metricFilter === "payroll" && isPayroll(expense));
        const matchesTab =
          tab === "All" ||
          (tab === "Recurring" && expense.recurring) ||
          (tab === "One-Time" && !expense.recurring) ||
          (tab === "Pending Approval" && isPending(expense)) ||
          (tab === "Reimbursable" && expense.reimbursable);
        const matchesDate =
          dateFilter === "Any time" ||
          (dateFilter === "Jan 2024"
            ? expense.date.startsWith("2024-01")
            : expense.date.startsWith("2023-12"));
        return (
          matchesSearch &&
          matchesMetric &&
          matchesTab &&
          matchesDate &&
          (categoryFilter === "All categories" ||
            expense.category === categoryFilter) &&
          (statusFilter === "All statuses" || expense.status === statusFilter)
        );
      }),
    [
      expenses,
      search,
      tableSearch,
      tab,
      dateFilter,
      categoryFilter,
      statusFilter,
      metricFilter,
    ],
  );

  function showMetric(metric: "all" | "cloud-software" | "payroll" | "pending") {
    setSearch("");
    setTableSearch("");
    setCategoryFilter("All categories");
    setStatusFilter("All statuses");
    setDateFilter("Any time");
    setMetricFilter(metric === "cloud-software" || metric === "payroll" ? metric : null);
    setTab(metric === "pending" ? "Pending Approval" : "All");
  }

  async function saveExpense(values: Omit<StoredExpense, "id">, existingId?: string) {
    const id =
      existingId ??
      `EXP-${Math.max(2084, ...expenses.map((expense) => Number(expense.id.replace("EXP-", "")) || 0)) + 1}`;
    const previous = existingId
      ? expenses.find((expense) => expense.id === existingId)
      : undefined;
    const updated = { ...previous, ...values, id };
    if (!(await saveExpenses(
      existingId
        ? expenses.map((expense) =>
            expense.id === existingId ? updated : expense,
          )
        : [updated, ...expenses],
    ))) return;
    setFormExpense(undefined);
  }

  async function setExpenseStatus(id: string, status: ExpenseStatus) {
    const message = status === "Approved" ? "Approved by Workspace Owner" : status === "Rejected" ? "Rejected by Workspace Owner" : "Marked pending by Workspace Owner";
    if (!(await saveExpenses(
      expenses.map((expense) =>
        expense.id === id
          ? { ...expense, status, approvalTrail: [{ event: message, by: "Workspace Owner", at: new Date().toISOString() }, ...(expense.approvalTrail ?? [])] }
          : expense,
      ),
    ))) return;
    setPendingReviewId(null);
  }

  async function keepPending(id: string) {
    setPendingReviewId(id);
    if (!(await saveExpenses(expenses.map((expense) => expense.id === id
      ? { ...expense, approvalTrail: [{ event: "Kept pending for later review", by: "Workspace Owner", at: new Date().toISOString() }, ...(expense.approvalTrail ?? [])] }
      : expense)))) return;
  }

  async function confirmDelete() {
    if (!deleteExpense) return;
    if (!(await saveExpenses(expenses.filter((expense) => expense.id !== deleteExpense.id)))) return;
    setDeleteExpense(null);
  }

  function exportCsv() {
    const rows = [
      [
        "Expense ID",
        "Vendor / Description",
        "Category",
        "Payment Method",
        "Date",
        "Status",
        "Amount",
      ],
      ...visibleExpenses.map((expense) => [
        expense.id,
        expense.vendor
          ? `${expense.vendor} - ${expense.description}`
          : expense.description,
        expense.category,
        expense.method,
        expense.date,
        expense.status,
        String(expense.amount),
      ]),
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
    anchor.download = "founder-os-expenses.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const filterClass =
    "h-[36px] appearance-none shrink-0 rounded-[8px] border border-white/[0.12] bg-[#191a1a] py-0 pl-[10px] pr-[34px] text-[12px] text-white/70 outline-none transition focus:border-[#31bd79] focus:ring-2 focus:ring-[#20b987]/15";
  const tabs = [
    "All",
    "Recurring",
    "One-Time",
    "Pending Approval",
    "Reimbursable",
  ];
  const actions = (
    <>
      <button
        type="button"
        onClick={exportCsv}
        className="inline-flex h-[34px] items-center gap-[6px] whitespace-nowrap rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[12px] text-[12px] transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <DownloadIcon />
        Export CSV
      </button>
      <button
        type="button"
        onClick={() => router.push(`${expenseBase}/add`)}
        className="inline-flex h-[34px] items-center gap-[6px] whitespace-nowrap rounded-[7px] bg-[#20ad83] px-[12px] text-[12px] font-medium transition hover:bg-[#2cc995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <PlusIcon />
        Add Expense
      </button>
    </>
  );

  return (
    <OwnerWorkspacePage
      activePage="Expenses"
      title="Expenses"
      description="Monitor, categorize, and control your business spending and recurring costs."
      searchValue={search}
      onSearchChange={setSearch}
      actions={actions}
    >
      <style jsx global>{`
        @keyframes expense-line-draw {
          from {
            stroke-dashoffset: 1;
            opacity: 0.35;
          }
          to {
            stroke-dashoffset: 0;
            opacity: 1;
          }
        }
        @keyframes expense-fill-rise {
          from {
            opacity: 0;
            transform: translateY(9px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .expense-chart-line {
          stroke-dasharray: 1;
          stroke-dashoffset: 0;
          animation: expense-line-draw 1.25s cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        .expense-chart-fill {
          transform-origin: bottom;
          animation: expense-fill-rise 0.85s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .expense-chart-line,
          .expense-chart-fill {
            animation: none !important;
          }
        }
      `}</style>
      <div className="grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <SummaryCard
          title="Total Expenses"
          value={formatINR(metrics.all.total)}
          tag={monthlyChange(metrics.all.series)}
          tagClass="bg-[#38254f] text-[#bd91ee]"
          note="Latest month vs previous"
          color="#a46be9"
          fill="expense-total"
          series={metrics.all.series}
          index={0}
          active={tab === "All" && metricFilter === null && categoryFilter === "All categories" && statusFilter === "All statuses" && dateFilter === "Any time" && !search && !tableSearch}
          onClick={() => showMetric("all")}
        />
        <SummaryCard
          title="Cloud & Software"
          value={formatINR(metrics.cloudSoftware.total)}
          tag={monthlyChange(metrics.cloudSoftware.series)}
          tagClass="bg-[#493719] text-[#f1bd53]"
          note={`${expenseShare(metrics.cloudSoftware.total)} of total expenses`}
          secondNote="Latest month vs previous"
          color="#edb43e"
          fill="expense-cloud"
          series={metrics.cloudSoftware.series}
          index={1}
          active={metricFilter === "cloud-software"}
          onClick={() => showMetric("cloud-software")}
        />
        <SummaryCard
          title="Payroll & Contractors"
          value={formatINR(metrics.payroll.total)}
          tag={expenseShare(metrics.payroll.total)}
          tagClass="bg-[#193c5c] text-[#8ec8fb]"
          note="Share of total expenses"
          color="#529bdc"
          fill="expense-payroll"
          series={metrics.payroll.series}
          index={2}
          active={metricFilter === "payroll"}
          onClick={() => showMetric("payroll")}
        />
        <SummaryCard
          title="Pending Approvals"
          value={formatINR(metrics.pending.total)}
          tag={`${metrics.pendingCount} ${metrics.pendingCount === 1 ? "bill" : "bills"}`}
          tagClass="bg-[#4c3021] text-[#e6a05c]"
          note="Awaiting founder review"
          color="#ef777b"
          fill="expense-pending"
          series={metrics.pending.series}
          index={3}
          active={tab === "Pending Approval"}
          onClick={() => showMetric("pending")}
        />
      </div>

      <section className="mt-[11px] rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
        <div className="mb-[12px] flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Expense type"
            className="flex max-w-full overflow-x-auto rounded-[8px] border border-white/[0.12] bg-[#191a1a] p-[2px]"
          >
            {tabs.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                onClick={() => {
                  setTab(item);
                  setMetricFilter(null);
                }}
                className={`whitespace-nowrap rounded-[6px] px-[11px] py-[6px] text-[12px] transition ${tab === item ? "bg-white/[0.09] text-white" : "text-white/60 hover:text-white"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-[36px] w-[min(220px,calc(100vw-40px))] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-white/50">
              <SearchIcon />
              <input
                value={tableSearch}
                onChange={(event) => {
                  setTableSearch(event.target.value);
                  setMetricFilter(null);
                }}
                placeholder="Search expenses..."
                aria-label="Search expenses"
                className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45"
              />
            </label>
            <div className="relative">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setMetricFilter(null);
                }}
                className={filterClass}
              >
                {["All categories", ...categories].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setMetricFilter(null);
                }}
                className={filterClass}
              >
                {["All statuses", "Approved", "Pending", "Rejected"].map(
                  (item) => (
                    <option key={item}>{item}</option>
                  ),
                )}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Filter by date range"
                value={dateFilter}
                onChange={(event) => {
                  setDateFilter(event.target.value);
                  setMetricFilter(null);
                }}
                className={filterClass}
              >
                {["Any time", "Jan 2024", "Dec 2023"].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-white/[0.07] text-white/65">
                <th className="px-[11px] py-[10px] font-medium">Expense ID</th>
                <th className="px-[11px] py-[10px] font-medium">
                  Vendor / Description
                </th>
                <th className="px-[11px] py-[10px] font-medium">Category</th>
                <th className="px-[11px] py-[10px] font-medium">
                  Payment Method
                </th>
                <th className="px-[11px] py-[10px] font-medium">Date</th>
                <th className="px-[11px] py-[10px] font-medium">Status</th>
                <th className="px-[11px] py-[10px] text-right font-medium">
                  Amount
                </th>
                <th className="px-[11px] py-[10px] text-center font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleExpenses.map((expense) => (
                <tr
                  key={expense.id}
                  className="transactions-row border-b border-white/[0.1] last:border-b-0 hover:bg-white/[0.025]"
                >
                  <td className="whitespace-nowrap px-[11px] py-[10px] text-white/85">
                    #{expense.id}
                  </td>
                  <td className="px-[11px] py-[10px]">
                    <div className="whitespace-nowrap">
                      {expense.description}
                    </div>
                    {expense.vendor && (
                      <div className="mt-0.5 text-[10px] text-white/40">
                        {expense.vendor}
                      </div>
                    )}
                    {expense.submittedBy && (
                      <div className="mt-0.5 text-[10px] text-[#f4d079]/80">
                        Raised by {expense.submittedBy}
                      </div>
                    )}
                  </td>
                  <td className="px-[11px] py-[10px]">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-full px-[10px] py-[4px] ${categoryStyles[expense.category] ?? categoryStyles.Other}`}
                    >
                      {expense.category}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-[11px] py-[10px]">
                    {expense.method}
                  </td>
                  <td className="whitespace-nowrap px-[11px] py-[10px]">
                    {formatDate(expense.date)}
                  </td>
          <td className="px-[11px] py-[8px]">
            <div className="flex min-w-[138px] flex-col items-start gap-1.5">
              <span className={`inline-flex rounded-full px-[10px] py-[4px] ${statusStyles[expense.status]}`}>{expense.status}</span>
              {expense.status === "Pending" && <>
                <div className="relative w-full">
                  <select
                    aria-label={`Review ${expense.id}`}
                    defaultValue=""
                    onChange={(event) => {
                      if (event.target.value === "keep") keepPending(expense.id);
                      if (event.target.value === "approve") setExpenseStatus(expense.id, "Approved");
                      if (event.target.value === "reject") setExpenseStatus(expense.id, "Rejected");
                      event.currentTarget.value = "";
                    }}
                    className="h-[27px] w-full appearance-none rounded-md border border-white/[0.12] bg-[#191a1a] px-1.5 pr-7 text-[10px] text-white/70 outline-none focus:border-[#31bd79]"
                  >
                    <option value="" disabled>Review expense…</option>
                    <option value="keep">Keep pending</option>
                    <option value="approve">Approve now</option>
                    <option value="reject">Reject now</option>
                  </select>
                  <SelectChevron />
                </div>
                {pendingReviewId === expense.id && (
                  <div className="relative w-full">
                    <select
                      aria-label={`Choose approval or rejection for ${expense.id}`}
                      defaultValue=""
                      onChange={(event) => {
                        if (event.target.value === "approve") setExpenseStatus(expense.id, "Approved");
                        if (event.target.value === "reject") setExpenseStatus(expense.id, "Rejected");
                      }}
                      className="h-[27px] w-full appearance-none rounded-md border border-[#c39135]/40 bg-[#2a2419] px-1.5 pr-7 text-[10px] text-[#f4d079] outline-none focus:border-[#31bd79]"
                    >
                      <option value="" disabled>Keep pending · decide…</option>
                      <option value="approve">Approve</option>
                      <option value="reject">Reject</option>
                    </select>
                    <SelectChevron />
                  </div>
                )}
              </>}
            </div>
          </td>
                  <td className="whitespace-nowrap px-[11px] py-[10px] text-right">
                    {formatINR(expense.amount)}
                  </td>
                  <td className="px-[11px] py-[8px]">
                    <div className="flex justify-center gap-[7px]">
                      <IconButton
                        label={`Edit ${expense.id}`}
                        href={`${expenseBase}/${expense.id}/edit`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-4 w-4"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
                          <path d="M13 20h7" />
                        </svg>
                      </IconButton>
                      <IconButton
                        label={`View ${expense.id}`}
                        href={`${expenseBase}/${expense.id}`}
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-4 w-4"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                          <circle cx="12" cy="12" r="2.4" />
                        </svg>
                      </IconButton>
                      <IconButton
                        label={`Download ${expense.id}`}
                        onClick={() => downloadReceipt(expense, orgSlug)}
                      >
                        <DownloadIcon />
                      </IconButton>
                      <IconButton
                        label={`Delete ${expense.id}`}
                        onClick={() => setDeleteExpense(expense)}
                      >
                        <TrashIcon />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleExpenses.length === 0 && (
            <div className="py-12 text-center text-sm text-white/55">
              No expenses match these filters.
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px] text-white/55">
          <span>
            Showing {visibleExpenses.length} of {expenses.length} expenses
          </span>
          <span>Amounts in INR</span>
        </div>
      </section>

      {formExpense !== undefined && (
        <ExpenseForm
          expense={formExpense ?? undefined}
          onClose={() => setFormExpense(undefined)}
          onSave={saveExpense}
        />
      )}
      {deleteExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            className="w-full max-w-[390px] rounded-xl border border-white/10 bg-[#1b1c1c] p-5 shadow-2xl"
          >
            <h2 id="delete-expense-title" className="text-lg font-semibold">
              Delete expense?
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Delete #{deleteExpense.id} for {formatINR(deleteExpense.amount)}?
              This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteExpense(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-[#a43c38] px-4 py-2 text-sm font-medium hover:bg-[#bf4943]"
              >
                Delete Expense
              </button>
            </div>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}

function downloadReceipt(expense: StoredExpense, orgSlug: string) {
  if (expense.receiptId || expense.receiptDataUrl) {
    const anchor = document.createElement("a");
    anchor.href = expenseReceiptHref(orgSlug, expense.id);
    anchor.click();
    return;
  }
  const content = `Expense ${expense.id}\n${expense.description}\nVendor: ${expense.vendor || "—"}\nCategory: ${expense.category}\nDate: ${expense.date}\nPayment method: ${expense.method}\nStatus: ${expense.status}\nAmount: ${formatINR(expense.amount)}${expense.notes ? `\nNotes: ${expense.notes}` : ""}`;
  const url = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${expense.id}-receipt.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className="h-4 w-4"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
    </svg>
  );
}
