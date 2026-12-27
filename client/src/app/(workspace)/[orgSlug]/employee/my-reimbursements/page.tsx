"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircleIcon, PlusIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { employeeDate, employeeExpenseMatches, employeeMoney, summarizeEmployeeExpenses } from "@/components/employee/employee-dashboard-metrics";
import { useEmployeeWorkspace } from "@/components/employee/employee-workspace-shell";
import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { api, errorMessage } from "@/lib/api";
import { calendarDay, reportingDate } from "@/lib/reporting-dates";
import { refreshWorkspace } from "@/lib/workspace-state";

const panel = "min-w-0 rounded-xl border border-white/15 bg-[#15181b]";
const approvalDay = (expense: StoredExpense) => calendarDay(expense.reviewedAt ?? expense.date);

export default function EmployeeReimbursementsPage() {
  const { orgSlug } = useParams<{orgSlug:string}>();
  const { base, name, query, openExpense } = useEmployeeWorkspace();
  const [claims, setClaims] = useState<StoredExpense[]>();
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("30");
  const endpoint = `/workspaces/${encodeURIComponent(orgSlug)}/expense-reimbursements`;

  useEffect(() => {
    let active = true;
    const load = () => {
      api<{claims:StoredExpense[]}>(endpoint).then(
        (value) => { if (active) { setClaims(value.claims); setError(""); } },
        (failure) => { if (active) setError(errorMessage(failure)); },
      );
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [endpoint]);

  const today = calendarDay(reportingDate())!;
  const rows = (claims ?? []).filter((expense) => {
    const day = approvalDay(expense) ?? -Infinity;
    return (!period || (day >= today - Number(period) + 1 && day <= today)) && employeeExpenseMatches(expense, query);
  }).sort((a,b) => (approvalDay(b) ?? 0) - (approvalDay(a) ?? 0));
  const totals = summarizeEmployeeExpenses(rows);
  const paid = totals.approvedForPayment ? Math.round(100 * totals.reimbursed / totals.approvedForPayment) : 0;
  const pending = totals.approvedForPayment ? 100 - paid : 0;

  const metrics = [
    {title:"Total Approved", amount:totals.approvedForPayment, description:`${rows.length} approved ${rows.length === 1 ? "expense" : "expenses"}`, icon:CheckCircleIcon, tone:"border-violet-400/45 bg-[#2d2047] text-violet-300"},
    {title:"Total Reimbursed", amount:totals.reimbursed, description:"Payment completed", icon:CheckCircleIcon, tone:"border-emerald-300/45 bg-[#094536] text-emerald-300"},
    {title:"Remaining to Be Reimbursed", amount:totals.remaining, description:"Approved, payment pending", icon:WarningCircleIcon, tone:"border-amber-300/45 bg-[#493813] text-amber-300"},
  ];

  return (
    <section className="w-full min-w-0 space-y-4 px-4 py-5 text-white lg:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-tight">Reimbursements</h1>
          <p className="mt-1 text-[15px] text-white/65">Monitor your approved claims, payout progress, and completed bank transfers.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select aria-label="Reimbursement period" value={period} onChange={(event) => setPeriod(event.target.value)} className="h-10 rounded-lg border border-white/20 bg-[#14171a] px-3 text-sm text-white scheme-dark">
            <option value="30">Last 30 Days</option><option value="90">Last 90 Days</option><option value="">All time</option>
          </select>
          <Link href={base + "/raise-expense"} className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800">
            <PlusIcon size={19} aria-hidden="true" /> Submit Expense
          </Link>
        </div>
      </header>

      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      {!claims && !error && <p role="status" className="text-sm text-white/70">Loading reimbursements…</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.map(({title, amount, description, icon: Icon, tone}) => (
          <section key={title} className={`rounded-xl border px-4 py-3.5 ${tone}`}>
            <h2 className="flex items-center gap-2 text-sm"><Icon size={21} weight="fill" aria-hidden="true" /><span className="text-white">{title}</span></h2>
            <p className="mt-1 text-[30px] font-bold leading-tight text-white">{claims ? employeeMoney(amount) : "—"}</p>
            <p className="mt-1 text-sm text-white/80">{description}</p>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={panel + " p-4"}>
          <h2 className="text-lg font-semibold">Reimbursement Payout Progress</h2>
          <div className="mt-3 flex h-6 overflow-hidden rounded-full bg-white/10" aria-label={`${paid}% paid, ${pending}% payment pending`} role="img">
            {paid > 0 && <span className="flex items-center justify-center bg-[#31cf9a] text-xs font-bold text-[#10241c]" style={{width:`${paid}%`}}>{paid >= 8 && `${paid}%`}</span>}
            {pending > 0 && <span className="flex items-center justify-center bg-[#f4aa24] text-xs font-bold text-[#2a1d09]" style={{width:`${pending}%`}}>{pending >= 8 && `${pending}%`}</span>}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div><span className="inline-block size-3 rounded-sm bg-[#31cf9a]" /> <span className="text-white/75">Paid</span><p className="pl-4 font-semibold">{employeeMoney(totals.reimbursed)}</p></div>
            <div><span className="inline-block size-3 rounded-sm bg-[#f4aa24]" /> <span className="text-white/75">Approved / Payment Pending</span><p className="pl-4 font-semibold">{employeeMoney(totals.remaining)}</p></div>
          </div>
        </section>
        <section className={panel + " p-4"}>
          <h2 className="text-lg font-semibold">Payout Account Details</h2>
          <p className="mt-0.5 text-sm text-white/70">Payout details for {name}</p>
          <p className="mt-4 text-sm">Verified payout account details are unavailable.</p>
        </section>
      </div>

      <section className={panel + " overflow-hidden"}>
        <h2 className="px-4 py-3.5 text-lg font-semibold">Reimbursement History &amp; Payout Queue</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#22262a] text-white/65">
              <tr>{["Expense ID","Expense Title","Approved Date","Amount","Status","Payment Reference / Date","Action"].map((label) => (
                <th key={label} scope="col" className="px-4 py-2 font-semibold">{label}</th>
              ))}</tr>
            </thead>
            <tbody>
              {rows.map((expense) => (
                <tr key={expense.id} className="border-t border-white/15 odd:bg-black/10 [&>td]:px-4 [&>td]:py-2.5">
                  <td className="max-w-[120px] truncate" title={String(expense.id)}>{expense.id}</td>
                  <td>{expense.description}</td>
                  <td className="whitespace-nowrap">{expense.reviewedAt ? employeeDate(expense.reviewedAt) : "—"}</td>
                  <td>{employeeMoney(expense.amount)}</td>
                  <td><span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs ${expense.reimbursement ? "border-emerald-400/35 bg-emerald-950 text-emerald-200" : "border-amber-400/35 bg-amber-950 text-amber-200"}`}>{expense.reimbursement ? "Paid" : "Payment Pending"}</span></td>
                  <td>{expense.reimbursement ? employeeDate(expense.reimbursement.paidAt) : "—"}</td>
                  <td><button type="button" className="whitespace-nowrap text-white hover:underline" onClick={async () => { await refreshWorkspace(); openExpense(expense); }}>View Details</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {claims && !rows.length && <p className="p-7 text-center text-sm text-white/65">No reimbursements match this period and search.</p>}
      </section>
    </section>
  );
}
