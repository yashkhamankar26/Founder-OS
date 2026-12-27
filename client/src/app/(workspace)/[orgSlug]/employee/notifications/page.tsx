"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BellIcon, CheckCircleIcon, CheckIcon, ClockIcon, DotsThreeVerticalIcon, WalletIcon, XCircleIcon } from "@phosphor-icons/react";
import { employeeMoney } from "@/components/employee/employee-dashboard-metrics";
import { useEmployeeWorkspace } from "@/components/employee/employee-workspace-shell";
import { readExpenses } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { api, errorMessage } from "@/lib/api";
import { calendarDate, reportingDate } from "@/lib/reporting-dates";
import { refreshWorkspace } from "@/lib/workspace-state";

type Event = { id: string; expenseId: string; kind: "Pending" | "Approved" | "Rejected" | "Reimbursed"; at: string; amount: number; read: boolean };
const filters = ["All", "Approvals", "Expenses", "Reimbursements", "Reminders", "Updates"] as const;
const appearance = {
  Pending: { category: "Expenses", icon: ClockIcon, color: "bg-amber-950 text-amber-300", description: "is awaiting review", action: "View Expense" },
  Approved: { category: "Approvals", icon: CheckCircleIcon, color: "bg-emerald-950 text-emerald-300", description: "has been approved", action: "View Details" },
  Rejected: { category: "Approvals", icon: XCircleIcon, color: "bg-rose-950 text-rose-300", description: "has been rejected", action: "View Reason" },
  Reimbursed: { category: "Reimbursements", icon: WalletIcon, color: "bg-emerald-950 text-emerald-300", description: "has been marked as paid", action: "View Reimbursement" },
};
const control = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-55";

function timeAgo(at: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60000));
  if (minutes === 0) return "Just now";
  const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });
  if (minutes < 60) return relative.format(-minutes, "minute");
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), "hour");
  return relative.format(-Math.floor(minutes / 1440), "day");
}

export default function EmployeeNotificationsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { base, openExpense } = useEmployeeWorkspace();
  const [items, setItems] = useState<Event[]>();
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const [menu, setMenu] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endpoint = `/workspaces/${encodeURIComponent(orgSlug)}/employee-notifications`;
  useEffect(() => {
    let active = true;
    api<{ items: Event[] }>(endpoint).then(
      ({ items }) => { if (active) setItems(items); },
      (failure) => { if (active) setError(errorMessage(failure)); },
    );
    return () => { active = false; };
  }, [endpoint]);

  async function markRead(ids?: string[]) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await api<{ items: Event[] }>(endpoint + "/read", "PATCH", ids ? { ids } : {});
      setItems(response.items);
      setMenu(undefined);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  async function view(item: Event) {
    if (!item.read) await markRead([item.id]);
    if (item.kind === "Reimbursed") {
      router.push(base + "/my-reimbursements");
      return;
    }
    await refreshWorkspace();
    const expense = readExpenses().find((row) => String(row.id) === item.expenseId);
    if (expense) openExpense(expense);
    else router.push(base + "/my-expenses");
  }

  const shown = (items ?? []).filter((item) => filter === "All" || appearance[item.kind].category === filter);
  const today = reportingDate();
  const groups = [
    { title: "Today", rows: shown.filter((item) => calendarDate(item.at) === today) },
    { title: "Earlier", rows: shown.filter((item) => calendarDate(item.at) !== today) },
  ];

  return (
    <section className="w-full min-w-0 space-y-6 px-4 py-5 text-white lg:px-5">
      <p className="text-sm text-white/85">My Activities <span aria-hidden="true" className="mx-3">/</span> Notifications</p>
      <header className="flex items-center gap-5">
        <span className="grid size-[65px] shrink-0 place-items-center rounded-2xl bg-[#292929]"><BellIcon size={32} aria-hidden="true" /></span>
        <div><h1 className="text-[30px] leading-tight font-bold">Notifications</h1><p className="mt-1 text-base">Stay updated on your expenses, approvals and reimbursements.</p></div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Notification categories" className="flex flex-wrap gap-3">
          {filters.map((category) => (
            <button key={category} type="button" aria-pressed={filter === category} className={`${control} min-w-[90px] ${filter === category ? "border-emerald-500/50 bg-emerald-700 hover:bg-emerald-800" : "border-white/55 bg-[#131313]"}`} onClick={() => { setFilter(category); setMenu(undefined); }}>{category}</button>
          ))}
        </div>
        <button type="button" className={control + " border-white/55 bg-[#131313]"} disabled={busy || !items?.some((item) => !item.read)} onClick={() => void markRead()}><CheckIcon size={19} aria-hidden="true" />Mark all as read</button>
      </div>

      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="rounded-xl border border-white/15 bg-[#151515] px-4 py-4 sm:px-5">
        {!items && !error && <p role="status" className="py-4 text-sm text-white/70">Loading notifications…</p>}
        {items && !shown.length && <p className="py-5 text-sm text-white/70">No notifications in this category.</p>}
        {groups.filter((group) => group.rows.length).map(({ title, rows }) => (
          <section key={title} className="mb-2 last:mb-0">
            <h2 className="border-b border-white/10 pb-2 pt-2 text-lg font-bold">{title}</h2>
            <ul>
              {rows.map((item) => {
                const { icon: Icon, color, description, action } = appearance[item.kind];
                return (
                  <li key={item.id} className="relative flex flex-wrap items-center gap-3 border-b border-white/10 px-2 py-2.5 sm:flex-nowrap sm:gap-6 sm:px-3">
                    <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}><Icon size={25} aria-hidden="true" /></span>
                    <div className="min-w-[180px] flex-1">
                      <p className="text-[16px]">Your {item.kind === "Reimbursed" ? "reimbursement" : item.kind === "Pending" ? "expense submission" : "expense"} of <strong>{employeeMoney(item.amount)}</strong> {description}.</p>
                      <p className="mt-0.5 text-sm text-white/65">{!item.read && <><span className="mr-2 inline-block size-2 rounded-full bg-emerald-400" aria-hidden="true" /><span className="sr-only">Unread. </span></>}{timeAgo(item.at)}</p>
                    </div>
                    <button type="button" disabled={busy} className={control + " min-w-[144px] border-emerald-500 bg-[#0d1913]"} onClick={() => void view(item)}>{action}</button>
                    <button type="button" className="grid size-9 place-items-center rounded-lg text-white hover:bg-white/10" aria-label="Notification options" aria-expanded={menu === item.id} onClick={() => setMenu(menu === item.id ? undefined : item.id)}><DotsThreeVerticalIcon size={22} weight="bold" aria-hidden="true" /></button>
                    {menu === item.id && (
                      <div className="absolute right-2 top-full z-10 rounded-lg border border-white/15 bg-[#252525] p-1 shadow-lg">
                        {item.read ? <span className="block px-3 py-2 text-sm text-white/80">Already read</span> : (
                          <button type="button" disabled={busy} className="rounded-md px-3 py-2 text-white hover:bg-white/10" onClick={() => void markRead([item.id])}>Mark as read</button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
