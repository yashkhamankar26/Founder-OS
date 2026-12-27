"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CaretLeftIcon, CaretRightIcon, MagnifyingGlassIcon, PlusIcon } from "@phosphor-icons/react";
import { employeeExpenseStatus, employeeMoney } from "@/components/employee/employee-dashboard-metrics";
import { useEmployeeWorkspace } from "@/components/employee/employee-workspace-shell";
import { api, errorMessage } from "@/lib/api";
import { expenseReceiptHref } from "@/lib/expense-receipt";
import { calendarDate, calendarDay, reportingDate } from "@/lib/reporting-dates";
import { refreshWorkspace } from "@/lib/workspace-state";
import { readExpenses, subscribeToExpenses, type StoredExpense } from "../../owner/expenses/expense-store";

type Draft = { fields: { title: string; date: string; category: string; amount: string }; receipt?: { name: string } };
const empty: StoredExpense[] = [];
const tabs = ["All", "Draft", "Pending", "Approved", "Reimbursed", "Rejected"] as const;
const colors = {
  Draft: "bg-zinc-700 text-zinc-100",
  Pending: "bg-amber-900/70 text-amber-200",
  Approved: "bg-violet-900/70 text-violet-100",
  Reimbursed: "bg-emerald-900/75 text-emerald-200",
  Rejected: "bg-rose-900/75 text-rose-200",
};
const field = "h-10 rounded-lg border border-white/15 bg-[#16191c] px-3 text-sm text-white scheme-dark";
const dateLabel = new Intl.DateTimeFormat("en-GB", {day:"2-digit", month:"short", year:"numeric", timeZone:"UTC"});
const size = 6;

export default function EmployeeMyExpensesPage() {
  const { base, query, openExpense } = useEmployeeWorkspace();
  const { orgSlug } = useParams<{orgSlug: string}>();
  const submitted = useSearchParams().get("submitted");
  const root = `/workspaces/${encodeURIComponent(orgSlug)}`;
  const expenses = useSyncExternalStore(subscribeToExpenses, readExpenses, () => empty);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [search, setSearch] = useState("");
  const [days, setDays] = useState("30");
  const [range, setRange] = useState({from:"", to:""});
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [withdrawing, setWithdrawing] = useState<StoredExpense>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api<{draft: Draft | null}>(root + "/expense-submissions/draft").then(
      ({draft}) => { if (active) setDraft(draft); },
      (failure) => { if (active) setError(errorMessage(failure)); },
    );
    return () => { active = false; };
  }, [root]);

  const rows = [
    ...expenses.map((expense) => ({
      id: String(expense.id), title: expense.description, category: expense.category, date: expense.date,
      amount: expense.amount, receipt: expense.receiptName, status: employeeExpenseStatus(expense) as Exclude<keyof typeof colors, "Draft">,
      expense: expense as StoredExpense | undefined,
    })).sort((a, b) => (calendarDay(b.date) ?? 0) - (calendarDay(a.date) ?? 0)),
    ...(draft ? [{ id: "Draft", title: draft.fields.title || "Untitled expense", category: draft.fields.category,
      date: draft.fields.date, amount: draft.fields.amount ? Number(draft.fields.amount) : null,
      receipt: draft.receipt?.name, status: "Draft" as const, expense: undefined }] : []),
  ];
  const today = calendarDay(reportingDate())!;
  const inPeriod = rows.filter((row) => {
    const day = calendarDay(row.date);
    return row.status === "Draft" || !days || (day !== undefined && day >= today - Number(days) + 1 && day <= today);
  });
  const filtered = inPeriod.filter((row) => {
    const text = `${row.title} ${row.id}`.toLowerCase();
    const date = calendarDate(row.date);
    return (tab === "All" || row.status === tab) && (!status || row.status === status)
      && (!category || row.category === category)
      && [search, query].every((term) => text.includes(term.trim().toLowerCase()))
      && (!range.from || (date && date >= range.from)) && (!range.to || (date && date <= range.to));
  });
  const current = Math.min(page, Math.max(0, Math.ceil(filtered.length / size) - 1));
  const offset = current * size;

  async function withdraw() {
    if (!withdrawing || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(root + "/expenses/" + encodeURIComponent(withdrawing.id) + "/withdraw", "POST");
      setWithdrawing(undefined);
      setNotice("Expense withdrawn.");
      await refreshWorkspace();
    } catch (failure) {
      setError(errorMessage(failure));
      setWithdrawing(undefined);
      await refreshWorkspace();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto w-full min-w-0 space-y-6 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold leading-tight">My Expenses</h1>
          <p className="mt-1 text-white/65">View, filter, and manage all your submitted business expenses and drafts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select aria-label="Expense period" className={field} value={days} onChange={(event) => { setDays(event.target.value); setRange({from:"", to:""}); setPage(0); }}>
            <option value="30">Last 30 Days</option><option value="90">Last 90 Days</option><option value="">All time</option>
          </select>
          <Link className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800" href={base + "/raise-expense"}><PlusIcon size={20} /> Submit Expense</Link>
        </div>
      </header>
      <div className="flex w-fit max-w-full overflow-x-auto rounded-full border border-white/15 bg-[#202327]" aria-label="Filter by expense status" role="group">
        {tabs.map((item) => {
          const group = item === "All" ? inPeriod : inPeriod.filter((row) => row.status === item);
          return <button key={item} type="button" aria-pressed={tab === item} onClick={() => { setTab(item); setStatus(""); setPage(0); }}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${tab === item ? "bg-[#e0e2e5] text-black!" : "hover:bg-white/10"}`}>
            {item !== "All" && item !== "Draft" && <span className={`mr-2 inline-block size-2 rounded-full bg-current ${colors[item].split(" ")[1]}`} />}
            {item === "Draft" ? "Drafts" : item} ({group.length}{item !== "All" && item !== "Draft" ? " · " + employeeMoney(group.reduce((total, row) => total + (row.amount ?? 0), 0)) : ""})
          </button>;
        })}
      </div>
      {(notice || expenses.some((expense) => String(expense.id) === submitted && expense.status === "Pending")) && (
        <p role="status" className="text-emerald-200">{notice || "Expense submitted for owner approval."}</p>
      )}
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {withdrawing && (
        <div role="alertdialog" aria-label="Withdraw expense" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-400/30 bg-[#25191c] p-4">
          <p className="mr-auto">Withdraw {withdrawing.description} from approval?</p>
          <button type="button" disabled={busy} onClick={() => setWithdrawing(undefined)} className={field}>Cancel</button>
          <button type="button" disabled={busy} onClick={() => void withdraw()} className="rounded-lg bg-rose-800 px-4 py-2 text-white">{busy ? "Withdrawing…" : "Withdraw expense"}</button>
        </div>
      )}
      <div className="rounded-xl border border-white/15 bg-[#15181b]">
        <div className="flex flex-wrap gap-2 p-4">
          <label className={field + " flex min-w-[200px] flex-1 items-center gap-2"}>
            <MagnifyingGlassIcon size={19} aria-hidden="true" />
            <input aria-label="Search expenses" className="w-full outline-none" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Search expenses by title or ID..." />
          </label>
          <select aria-label="Category" className={field + " max-w-[180px]"} value={category} onChange={(event) => { setCategory(event.target.value); setPage(0); }}>
            <option value="">Category</option>{[...new Set(rows.map((row) => row.category).filter(Boolean))].sort().map((item) => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Status" className={field + " min-w-[130px]"} value={status} onChange={(event) => { setStatus(event.target.value); setTab("All"); setPage(0); }}>
            <option value="">Status</option>{tabs.slice(1).map((item) => <option key={item}>{item}</option>)}
          </select>
          <details className="relative">
            <summary className={field + " flex cursor-pointer items-center"}>Date Range</summary>
            <div className="absolute right-0 z-10 mt-1 grid gap-2 rounded-lg border border-white/15 bg-[#202327] p-3 text-sm">
              <label>From<input className={field + " block"} type="date" value={range.from} max={range.to || reportingDate()} onChange={(event) => { setRange({...range, from:event.target.value}); setDays(""); setPage(0); }} /></label>
              <label>To<input className={field + " block"} type="date" value={range.to} min={range.from} max={reportingDate()} onChange={(event) => { setRange({...range, to:event.target.value}); setDays(""); setPage(0); }} /></label>
              <button type="button" className={field} onClick={() => { setRange({from:"",to:""}); setPage(0); }}>Clear dates</button>
            </div>
          </details>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[930px] text-left text-sm">
            <thead className="border-y border-white/10 bg-[#23262a] text-white/65">
              <tr>{["Expense ID","Expense Title","Category","Expense Date","Amount (₹)","Receipt","Status","Actions"].map((label) => <th key={label} scope="col" className="px-3 py-2.5 font-semibold first:pl-5">{label}</th>)}</tr>
            </thead>
            <tbody>
              {filtered.slice(offset, offset + size).map((row) => {
                const date = calendarDate(row.date);
                const expense = row.expense;
                return (
                  <tr key={row.id} className="h-[54px] border-b border-white/15 odd:bg-black/10 [&>td]:px-3 [&>td]:py-2 [&>td:first-child]:pl-5">
                    <td title={row.id} className="max-w-[110px] truncate">{row.id}</td><td>{row.title}</td><td>{row.category || "—"}</td>
                    <td className="whitespace-nowrap">{date ? dateLabel.format(new Date(date)) : "—"}</td>
                    <td className="whitespace-nowrap">{row.amount === null ? "—" : employeeMoney(row.amount)}</td>
                    <td className="max-w-[160px] break-words">{expense && row.receipt && (expense.receiptId || expense.receiptDataUrl)
                      ? <a href={expenseReceiptHref(orgSlug, expense.id)} className="hover:underline">{row.receipt}</a>
                      : row.receipt ?? (expense ? "Missing" : "Pending Upload")}</td>
                    <td><span className={`rounded-full px-2.5 py-1 text-xs ${colors[row.status]}`}>{row.status}</span></td>
                    <td>
                      {!expense ? <Link className="hover:underline" href={base + "/raise-expense"}>Edit Draft</Link> : (
                        <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                          <button type="button" className="hover:underline" onClick={() => openExpense(expense)}>{row.status === "Rejected" ? "View Reason" : row.status === "Pending" ? "View" : "View Details"}</button>
                          {row.status === "Pending" && <button type="button" className="hover:underline" onClick={() => setWithdrawing(expense)}>Withdraw</button>}
                          {row.status === "Rejected" && <Link className="hover:underline" href={base + "/raise-expense?resubmit=" + encodeURIComponent(expense.id)}>Resubmit</Link>}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!filtered.length && <p className="p-8 text-center text-white/65">No expenses match these filters.</p>}
        </div>
        <footer className="flex items-center justify-between gap-3 p-4 text-sm text-white/70">
          <span>{filtered.length ? `Showing ${offset + 1}–${Math.min(offset + size, filtered.length)} of ${filtered.length} expenses` : "0 expenses"}</span>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)} className="grid size-8 place-items-center rounded-lg border border-white/15 disabled:opacity-30"><CaretLeftIcon /></button>
            <button type="button" aria-label="Next page" disabled={offset + size >= filtered.length} onClick={() => setPage(current + 1)} className="grid size-8 place-items-center rounded-lg border border-white/15 disabled:opacity-30"><CaretRightIcon /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
