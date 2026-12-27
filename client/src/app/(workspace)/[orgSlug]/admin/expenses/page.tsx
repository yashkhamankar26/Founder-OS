"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { DashboardIcon, useAdminShell } from "../admin-shell";
import {
  initialExpenses,
  readExpenses,
  saveExpenses,
  subscribeToExpenses,
  type ExpenseStatus,
  type StoredExpense,
} from "../../owner/expenses/expense-store";

type ExpenseTab = "All" | ExpenseStatus;
type ExpenseForm = {
  description: string;
  category: string;
  submittedBy: string;
  date: string;
  amount: string;
  method: string;
  status: ExpenseStatus;
  notes: string;
};
const blankForm: ExpenseForm = {
  description: "",
  category: "Software",
  submittedBy: "",
  date: new Date().toISOString().slice(0, 10),
  amount: "",
  method: "Corporate Card",
  status: "Pending",
  notes: "",
};
const currency = (amount: number) =>
  `₹${Math.round(amount).toLocaleString("en-IN")}`;
const statusTone: Record<ExpenseStatus, string> = {
  Pending: "border-amber-400/20 bg-amber-500/20 text-[#ffd374]",
  Approved: "border-emerald-400/20 bg-emerald-500/20 text-[#70d89f]",
  Rejected: "border-rose-400/20 bg-rose-500/20 text-[#ff938c]",
};
const categoryTone: Record<string, string> = {
  Software: "bg-blue-500/20 text-blue-200",
  "Cloud & Hosting": "bg-blue-500/20 text-blue-200",
  Payroll: "bg-violet-500/20 text-violet-200",
  Operations: "bg-white/15 text-white/80",
  Marketing: "bg-amber-500/20 text-amber-200",
  Travel: "bg-amber-500/20 text-amber-200",
  "Travel & Lodging": "bg-amber-500/20 text-amber-200",
};
const fieldClass =
  "mt-1.5 h-10 w-full rounded-lg border border-white/[.13] bg-[#151718] px-3 text-sm text-white outline-none focus:border-[#31bd91]";
const categories = [
  "Software",
  "Cloud & Hosting",
  "Payroll",
  "Operations",
  "Marketing",
  "Travel",
  "Other",
];

function PersonBadge({ name }: { name: string }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?";
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 bg-gradient-to-br from-[#59616a] to-[#282d32] text-[10px] font-medium text-white/90">
      {initials}
    </span>
  );
}

function SearchIcon() {
  return <DashboardIcon name="search" className="h-4 w-4 shrink-0" />;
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
function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="m12.8 4.2 3 3M3 17l3.5-.7L16.3 6.5a2.1 2.1 0 0 0-3-3L3.5 13.3 3 17Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function SendIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="m17 3-6.7 14-2.5-5.8L2 8.7 17 3Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="m7.8 11.2 4-4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ExpenseDialog({
  expense,
  onClose,
  onSave,
}: {
  expense: StoredExpense | null;
  onClose: () => void;
  onSave: (form: ExpenseForm) => void;
}) {
  const [form, setForm] = useState<ExpenseForm>(
    expense
      ? {
          description: expense.description,
          category: expense.category,
          submittedBy: expense.submittedBy || "",
          date: expense.date,
          amount: String(expense.amount),
          method: expense.method,
          status: expense.status,
          notes: expense.notes || "",
        }
      : blankForm,
  );
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !form.description.trim() ||
      !form.amount ||
      Number(form.amount) <= 0 ||
      !form.submittedBy.trim()
    ) {
      setError("Enter an expense name, a positive amount, and the submitter.");
      return;
    }
    onSave(form);
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="w-full max-w-[560px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              {expense ? `Edit Expense ${expense.id}` : "Add Expense"}
            </h2>
            <p className="mt-1 text-sm text-white/55">
              Record company spending and its approval status.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-xl text-white/55"
          >
            ×
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-white/65 sm:col-span-2">
            Expense title
            <input
              autoFocus
              required
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className={fieldClass}
              placeholder="e.g. Cloud hosting"
            />
          </label>
          <label className="text-xs text-white/65">
            Category
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={fieldClass}
            >
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-white/65">
            Amount (INR)
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className={fieldClass}
              placeholder="0.00"
            />
          </label>
          <label className="text-xs text-white/65">
            Submitted by
            <input
              required
              value={form.submittedBy}
              onChange={(e) =>
                setForm({ ...form, submittedBy: e.target.value })
              }
              className={fieldClass}
              placeholder="Team member name"
            />
          </label>
          <label className="text-xs text-white/65">
            Expense date
            <input
              required
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={fieldClass}
            />
          </label>
          <label className="text-xs text-white/65">
            Payment method
            <select
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value })}
              className={fieldClass}
            >
              {[
                "Corporate Card",
                "NEFT",
                "Bank Transfer",
                "UPI",
                "Cash",
                "Other",
              ].map((method) => (
                <option key={method}>{method}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-white/65">
            Approval status
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as ExpenseStatus })
              }
              className={fieldClass}
            >
              <option>Pending</option>
              <option>Approved</option>
              <option>Rejected</option>
            </select>
          </label>
          <label className="text-xs text-white/65 sm:col-span-2">
            Notes
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-white/[.13] bg-[#151718] px-3 py-2 text-sm text-white outline-none focus:border-[#31bd91]"
              placeholder="Optional details"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-rose-300">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/[.06]"
          >
            Cancel
          </button>
          <button
            data-workspace-button="primary"
            type="submit"
            className="rounded-lg bg-gradient-to-r from-[#22bd8a] to-[#12a879] px-4 py-2 text-sm font-medium"
          >
            {expense ? "Save Changes" : "Add Expense"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AdminExpensesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { query: globalQuery } = useAdminShell();
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    () => readExpenses(initialExpenses),
    () => initialExpenses,
  );
  const [tab, setTab] = useState<ExpenseTab>("All");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [sort, setSort] = useState("Newest first");
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<StoredExpense | null | undefined>(
    undefined,
  );
  const [viewing, setViewing] = useState<StoredExpense | null>(null);
  const [notice, setNotice] = useState("");
  const query = `${globalQuery} ${search}`.trim().toLowerCase();
  const visible = useMemo(() => {
    const filtered = expenses.filter((expense) => {
      const matchesTab = tab === "All" || expense.status === tab;
      const text =
        `${expense.id} ${expense.description} ${expense.category} ${expense.vendor || ""} ${expense.submittedBy || ""}`.toLowerCase();
      return (
        matchesTab &&
        text.includes(query) &&
        (category === "All categories" || category === expense.category)
      );
    });
    return filtered.sort((a, b) =>
      sort === "Oldest first"
        ? a.date.localeCompare(b.date)
        : sort === "Amount high to low"
          ? b.amount - a.amount
          : sort === "Amount low to high"
            ? a.amount - b.amount
            : b.date.localeCompare(a.date),
    );
  }, [expenses, tab, query, category, sort]);
  const pending = expenses.filter((expense) => expense.status === "Pending");
  const approved = expenses.filter((expense) => expense.status === "Approved");
  const rejected = expenses.filter((expense) => expense.status === "Rejected");
  const approvedAmount = approved.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );
  const submittedByMe = expenses.filter((expense) =>
    expense.submittedBy?.toLowerCase().includes("admin"),
  ).length;
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const rows = visible.slice(page * pageSize, (page + 1) * pageSize);
  const tabs: { label: ExpenseTab; count: number }[] = [
    { label: "All", count: expenses.length },
    { label: "Pending", count: pending.length },
    { label: "Approved", count: approved.length },
    { label: "Rejected", count: rejected.length },
  ];

  async function saveExpense(form: ExpenseForm) {
    const id = dialog
      ? dialog.id
      : `EXP-${Math.max(2084, ...expenses.map((expense) => Number(expense.id.replace("EXP-", "")) || 0)) + 1}`;
    const previous = dialog || undefined;
    const entry: StoredExpense = {
      ...previous,
      id,
      description: form.description.trim(),
      category: form.category,
      method: form.method,
      date: form.date,
      amount: Number(form.amount),
      status: form.status,
      recurring: previous?.recurring ?? false,
      reimbursable: previous?.reimbursable ?? false,
      vendor: previous?.vendor || form.description.trim(),
      submittedBy: form.submittedBy.trim(),
      notes: form.notes.trim(),
      approvalTrail: [
        {
          event: previous ? "Expense updated" : "Expense submitted",
          by: "Organization Admin",
          at: new Date().toISOString(),
        },
        ...(previous?.approvalTrail || []),
      ],
    };
    if (!(await saveExpenses(
      previous
        ? expenses.map((expense) => (expense.id === id ? entry : expense))
        : [entry, ...expenses],
    ))) return;
    setDialog(undefined);
    setPage(0);
    setNotice(previous ? `${id} updated.` : `${id} added to expenses.`);
  }
  async function updateStatus(expense: StoredExpense, status: ExpenseStatus) {
    const event =
      status === "Approved"
        ? "Approved by Organization Admin"
        : status === "Rejected"
          ? "Rejected by Organization Admin"
          : "Marked pending by Organization Admin";
    if (!(await saveExpenses(
      expenses.map((entry) =>
        entry.id === expense.id
          ? {
              ...entry,
              status,
              approvalTrail: [
                {
                  event,
                  by: "Organization Admin",
                  at: new Date().toISOString(),
                },
                ...(entry.approvalTrail || []),
              ],
            }
          : entry,
      ),
    ))) return;
    setNotice(`${expense.id} marked ${status.toLowerCase()}.`);
  }
  function exportCsv() {
    const rows = [
      [
        "Expense ID",
        "Description",
        "Category",
        "Submitter",
        "Date",
        "Amount",
        "Status",
      ],
      ...visible.map((expense) => [
        expense.id,
        expense.description,
        expense.category,
        expense.submittedBy || "",
        expense.date,
        String(expense.amount),
        expense.status,
      ]),
    ];
    const csv = rows
      .map((line) =>
        line.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `expenses-${orgSlug}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-5 pt-2.5 sm:px-3.5">
      <div className="mb-4 flex items-center gap-2 text-[12px] text-white/55">
        <span>Dashboard</span>
        <span>/</span>
        <span className="text-white">Expenses</span>
      </div>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[25px] font-bold leading-tight">Expenses</h1>
          <p className="mt-0.5 text-[14px] text-white/65">
            Submit, track, and manage company expense records for approval.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            data-workspace-button="secondary"
            onClick={exportCsv}
            className="inline-flex h-[36px] items-center gap-1.5 rounded-lg border border-white/[.14] bg-white/[.045] px-3 text-[13px] hover:bg-white/[.1]"
          >
            <DashboardIcon name="receipt" className="h-4 w-4" />
            Export CSV
          </button>
          <button
            data-workspace-button="primary"
            onClick={() =>
              router.push(`/${encodeURIComponent(orgSlug)}/admin/expenses/add`)
            }
            className="inline-flex h-[36px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#22bd8a] to-[#12a879] px-3 text-[13px] font-medium hover:brightness-110"
          >
            <DashboardIcon name="plus" className="h-4 w-4" />
            Add Expense
          </button>
        </div>
      </div>
      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
        >
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
      <section className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Pending Expenses",
            value: pending.length,
            detail: `${pending.length} awaiting review`,
            icon: "alertTriangle" as const,
            tone: "border-[#d7a64f]/70 bg-gradient-to-br from-[#79500e] to-[#60400e]",
            badge: "bg-[#ce921e]/60",
            color: "text-[#ffd374]",
          },
          {
            title: "Approved This Month",
            value: currency(approvedAmount),
            detail: `${approved.length} records approved`,
            icon: "receipt" as const,
            tone: "border-[#43c99c]/70 bg-gradient-to-br from-[#126b54]/90 to-[#104a3d]",
            badge: "bg-[#22b989]/60",
            color: "text-[#7de2b7]",
          },
          {
            title: "Submitted by Me",
            value:
              submittedByMe ||
              expenses.filter((expense) => expense.submittedBy).length,
            detail: `${currency(expenses.filter((expense) => expense.submittedBy).reduce((sum, expense) => sum + expense.amount, 0))} total value`,
            icon: "userPlus" as const,
            tone: "border-[#5999ec]/70 bg-gradient-to-br from-[#245b93] to-[#183e68]",
            badge: "bg-[#3189ed]/60",
            color: "text-[#8dc9ff]",
          },
          {
            title: "Rejected / Needs Edit",
            value: rejected.length,
            detail: "Require revision",
            icon: "close" as const,
            tone: "border-[#de7974]/70 bg-gradient-to-br from-[#803b38] to-[#602d2c]",
            badge: "bg-[#df595c]/70",
            color: "text-[#ff938c]",
          },
        ].map((card) => (
          <article
            key={card.title}
            className={`min-h-[92px] rounded-[10px] border p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.07)] ${card.tone}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-medium">{card.title}</p>
              <span
                className={`grid h-8 w-8 place-items-center rounded-full ${card.badge}`}
              >
                <DashboardIcon name={card.icon} className="h-[18px] w-[18px]" />
              </span>
            </div>
            <p className="mt-0.5 text-[27px] font-semibold leading-none">
              {card.value}
            </p>
            <p className={`mt-1 text-[13px] ${card.color}`}>{card.detail}</p>
          </article>
        ))}
      </section>
      <section className="rounded-[11px] border border-white/[.11] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5 shadow-[0_8px_28px_rgba(0,0,0,.16)] sm:p-3">
        <div className="flex items-center gap-4 overflow-x-auto border-b border-white/[.1] px-1.5">
          {tabs.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setTab(item.label);
                setPage(0);
              }}
              aria-pressed={tab === item.label}
              className={`relative shrink-0 px-1.5 pb-2 pt-1 text-[13px] ${tab === item.label ? "text-white" : "text-white/60 hover:text-white"}`}
            >
              {item.label} ({item.count})
              {tab === item.label && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white" />
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 py-2.5 sm:flex-row">
          <label className="flex h-[34px] flex-1 items-center gap-2 rounded-lg border border-white/[.12] bg-white/[.035] px-2 text-white/50">
            <SearchIcon />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Search expenses by title, category, or submitter..."
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/45"
            />
          </label>
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(0);
            }}
            aria-label="Filter by category"
            className="h-[34px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>All categories</option>
            {Array.from(new Set(expenses.map((expense) => expense.category)))
              .sort()
              .map((name) => (
                <option key={name}>{name}</option>
              ))}
          </select>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort expenses"
            className="h-[34px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>Newest first</option>
            <option>Oldest first</option>
            <option>Amount high to low</option>
            <option>Amount low to high</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="h-[34px] bg-white/[.09] text-white/75">
                {[
                  "Expense / ID",
                  "Category",
                  "Submitted By",
                  "Date",
                  "Amount",
                  "Status",
                  "Actions",
                ].map((label, index) => (
                  <th
                    key={label}
                    className={`${index === 0 ? "rounded-l-md" : ""} ${index === 6 ? "rounded-r-md" : ""} px-2 font-medium`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((expense) => {
                const name =
                  expense.submittedBy?.split(" • ")[0] || "Team member";
                return (
                  <tr
                    key={expense.id}
                    className="h-[61px] border-b border-white/[.11] last:border-0 hover:bg-white/[.025]"
                  >
                    <td className="px-2">
                      <b className="block max-w-[240px] truncate font-medium">
                        {expense.description}
                      </b>
                      <small className="text-[11px] text-white/50">
                        {expense.id}
                        {expense.vendor ? ` · ${expense.vendor}` : ""}
                      </small>
                    </td>
                    <td className="px-2">
                      <span
                        className={`rounded-full px-2 py-1 text-[11px] ${categoryTone[expense.category] || "bg-white/10 text-white/80"}`}
                      >
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-2">
                      <div className="flex items-center gap-2">
                        <PersonBadge name={name} />
                        <span className="max-w-[150px] truncate">{name}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2">
                      {new Date(`${expense.date}T00:00:00`).toLocaleDateString(
                        "en-GB",
                        { day: "2-digit", month: "short", year: "numeric" },
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 font-medium">
                      {currency(expense.amount)}
                    </td>
                    <td className="px-2">
                      <span
                        className={`rounded-full border px-2 py-[3px] text-[11px] ${statusTone[expense.status]}`}
                      >
                        {expense.status}
                      </span>
                    </td>
                    <td className="px-2">
                      <div className="flex items-center gap-1">
                        <button
                          data-workspace-button="secondary"
                          onClick={() =>
                            router.push(
                              `/${encodeURIComponent(orgSlug)}/admin/expenses/${encodeURIComponent(expense.id)}`,
                            )
                          }
                          className="inline-flex h-[29px] items-center gap-1 rounded-md border border-white/[.12] bg-white/[.035] px-2 text-[11px] hover:bg-white/[.1]"
                        >
                          <EyeIcon />
                          View
                        </button>
                        <button
                          data-workspace-button="secondary"
                          onClick={() =>
                            router.push(
                              `/${encodeURIComponent(orgSlug)}/admin/expenses/${encodeURIComponent(expense.id)}/edit`,
                            )
                          }
                          aria-label={`Edit ${expense.id}`}
                          title="Edit expense"
                          className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:bg-white/[.1] hover:text-white"
                        >
                          <EditIcon />
                        </button>
                        {expense.status === "Pending" && (
                          <button
                            data-workspace-button="secondary"
                            onClick={() => updateStatus(expense, "Approved")}
                            aria-label={`Approve ${expense.id}`}
                            title="Approve expense"
                            className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:border-emerald-400/30 hover:bg-emerald-500/10 hover:text-emerald-300"
                          >
                            <SendIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-12 text-center text-sm text-white/50"
                  >
                    No expenses match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex items-center justify-between pt-2 text-[12px] text-white/65">
          <span>
            Showing{" "}
            {visible.length
              ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, visible.length)}`
              : "0"}{" "}
            of {visible.length} expenses
          </span>
          <div className="flex gap-1">
            <button
              data-workspace-button="secondary"
              disabled={page === 0}
              onClick={() => setPage(0)}
              aria-label="First page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              |‹
            </button>
            <button
              data-workspace-button="secondary"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              aria-label="Previous page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ‹
            </button>
            <span className="grid h-7 min-w-7 place-items-center rounded-md bg-white/[.08] px-2">
              {page + 1}
            </span>
            <button
              data-workspace-button="secondary"
              disabled={page >= pageCount - 1}
              onClick={() =>
                setPage((current) => Math.min(pageCount - 1, current + 1))
              }
              aria-label="Next page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›
            </button>
            <button
              data-workspace-button="secondary"
              disabled={page >= pageCount - 1}
              onClick={() => setPage(pageCount - 1)}
              aria-label="Last page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›|
            </button>
          </div>
        </footer>
      </section>
      {dialog !== undefined && (
        <ExpenseDialog
          expense={dialog}
          onClose={() => setDialog(undefined)}
          onSave={saveExpense}
        />
      )}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewing(null);
          }}
        >
          <section className="w-full max-w-[480px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-white/45">
                  Expense details
                </p>
                <h2 className="mt-1 text-xl font-semibold">
                  {viewing.description}
                </h2>
                <p className="text-sm text-white/55">
                  {viewing.id} · {viewing.category}
                </p>
              </div>
              <button
                onClick={() => setViewing(null)}
                aria-label="Close"
                className="text-xl text-white/55"
              >
                ×
              </button>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              {[
                ["Submitted by", viewing.submittedBy?.split(" • ")[0] || "—"],
                ["Date", viewing.date],
                ["Payment method", viewing.method],
                ["Amount", currency(viewing.amount)],
                ["Status", viewing.status],
                ["Notes", viewing.notes || "—"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-5">
                  <dt className="text-white/55">{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                onClick={() => {
                  setViewing(null);
                  router.push(
                  `/${encodeURIComponent(orgSlug)}/admin/expenses/${encodeURIComponent(viewing.id)}`,
                  );
                }}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]"
              >
                Open full record
              </button>
              <button
                data-workspace-button="primary"
                onClick={() => {
                  setViewing(null);
                  router.push(
                    `/${encodeURIComponent(orgSlug)}/admin/expenses/${encodeURIComponent(viewing.id)}/edit`,
                  );
                }}
                className="rounded-lg bg-gradient-to-r from-[#22bd8a] to-[#12a879] px-3 py-2 text-sm"
              >
                Edit Expense
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
