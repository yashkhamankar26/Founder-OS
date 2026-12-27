"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { currency, expenseOutstandingPaise, useWorkspaceFinance } from "@/lib/workspace-finance";
import { button, field, panel, useWorkflows } from "@/components/workflows/workflow-client";

export function FinanceExpensePayment({ expense }: { expense: StoredExpense }) {
  const { data, workspace, error, action, busy } = useWorkflows();
  const { transactions } = useWorkspaceFinance();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const requestId = useRef<string | undefined>(undefined);
  const outstanding = expenseOutstandingPaise(expense, transactions) / 100;
  const accounts = data?.accounts.filter((row) => row.status === "Active") ?? [];
  const payments = transactions.filter((row) => row.kind === "Expense" && row.status === "Completed" && !row.paymentCorrection &&
    String(row.linkedRecord) === String(expense.id));

  return (
    <section className={panel + " mb-3 space-y-2"} aria-label="Expense payment">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Payment status · {outstanding <= 0 ? "Paid" : outstanding < expense.amount ? "Partially Paid" : "Unpaid"}</h2>
          <p className="text-xs text-white/65">Outstanding balance {currency(outstanding)}</p>
        </div>
        {data?.writeExpensePayments && outstanding > 0 && !open && (
          <button type="button" className={button} onClick={() => { setOpen(true); setSaved(false); }}>Record payment</button>
        )}
      </div>
      {saved && <p role="status" className="text-sm text-emerald-200">Expense payment recorded.</p>}
      {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
      {open && data && (accounts.length ? (
        <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" onSubmit={async (event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          requestId.current ??= crypto.randomUUID();
          if (await action({
            action: "expense-payment", id: requestId.current, expenseId: String(expense.id),
            amount: Number(values.get("amount")), date: values.get("date"), accountId: values.get("account"), reference: values.get("reference"),
          })) {
            requestId.current = undefined;
            setOpen(false);
            setSaved(true);
          }
        }}>
          <label className="text-sm">Amount<input className={field} name="amount" type="number" min="0.01" max={outstanding} step="0.01" defaultValue={outstanding} required /></label>
          <label className="text-sm">Payment date<input className={field} name="date" type="date" defaultValue={data.today} max={data.today} required /></label>
          <label className="text-sm">Account<select className={field} name="account" required>
            <option value="">Select an account</option>
            {accounts.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select></label>
          <label className="text-sm">Payment reference<input className={field} name="reference" maxLength={120} required /></label>
          <p className="text-xs text-white/65 sm:col-span-2">Record a payment already made outside Founder OS.</p>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:justify-end">
            <button type="button" className={button} disabled={busy} onClick={() => { requestId.current = undefined; setOpen(false); }}>Cancel</button>
            <button className={button} disabled={busy}>{busy ? "Recording…" : "Record payment"}</button>
          </div>
        </form>
      ) : <p className="text-sm">An active cash account is required. <Link className="underline" href={workspace + "/finance/accounts/add"}>Add an account</Link></p>)}
      {payments.length > 0 && (
        <ul className="divide-y divide-white/10 text-sm">
          {payments.map((row) => (
            <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
              <Link className="underline" href={workspace + "/finance/transactions/" + encodeURIComponent(row.id)}>{row.reference || row.id}</Link>
              <span>{row.date} · {row.account} · {currency(Math.abs(row.amount))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
