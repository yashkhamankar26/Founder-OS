"use client";

import { readWorkspaceStorage, refreshWorkspace, saveWorkspaceStorage } from "@/lib/workspace-state";
import { api, errorMessage } from "@/lib/api";
import { reportingDate } from "@/lib/reporting-dates";
import { currency, useWorkspaceFinance } from "@/lib/workspace-finance";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { readInvoices, subscribeToInvoices, type InvoiceStatus, type StoredInvoice } from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";

type InvoicePaymentRow = StoredInvoice & { paidAmount: number; balance: number; project?: string };
const fallbackInvoices: InvoicePaymentRow[] = [];
const emptyInvoice: InvoicePaymentRow = { id: "", issueDate: "", dueDate: "", client: "", amount: 0, paidAmount: 0, balance: 0, status: "Draft" };
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const input = "mt-1 h-[36px] w-full rounded-[7px] border border-white/[.14] bg-[#151818] px-2.5 text-[12px] text-white outline-none focus:border-[#32bd92]";

export default function RecordPaymentPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const request = useRef<{ payload: string; id: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const listPath = "/" + encodeURIComponent(orgSlug) + "/finance/invoices";
  const { cash } = useWorkspaceFinance();
  const accounts = cash.accounts.filter((row) => row.status === "Active");
  const stored = useSyncExternalStore(subscribeToInvoices, () => readInvoices(fallbackInvoices), () => fallbackInvoices);
  const invoices: InvoicePaymentRow[] = stored.map((raw) => {
    const item = raw as InvoicePaymentRow;
    const paid = item.paidAmount ?? (item.status === "Paid" ? item.amount : 0);
    return { ...item, paidAmount: paid, balance: item.balance ?? Math.max(0, item.amount - paid), project: item.project ?? "General" };
  });
  const available = invoices.filter((item) => item.balance > 0 && item.status !== "Draft");
  const [invoiceId, setInvoiceId] = useState(searchParams.get("invoiceId") ?? available[0]?.id ?? "");
  const invoice = available.find((item) => item.id === invoiceId) ?? available[0] ?? emptyInvoice;
  const [date, setDate] = useState(reportingDate);
  const [fullBalance, setFullBalance] = useState(true);
  const [amountText, setAmountText] = useState("");
  const [method, setMethod] = useState("NEFT / RTGS Bank Transfer");
  const [account, setAccount] = useState(accounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [tdsOn, setTdsOn] = useState(false);
  const [tdsText, setTdsText] = useState("0");
  const [notes, setNotes] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [notice, setNotice] = useState("");
  const amount = fullBalance ? invoice.balance : Number(amountText) || 0;
  const tds = tdsOn ? Number(tdsText) || 0 : 0;
  const applied = amount + tds;
  const remaining = Math.max(0, invoice.balance - applied);
  const nextStatus: InvoiceStatus = remaining === 0 ? "Paid" : invoice.status === "Overdue" ? "Overdue" : "Pending";
  const customers = Array.from(new Set(available.map((item) => item.client)));
  const clientInvoices = available.filter((item) => item.client === invoice.client);

  function flash(message: string) { setNotice(message); window.setTimeout(() => setNotice(""), 2800); }
  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (!invoice.id) { flash("No open invoice is available."); return; }
    if (button?.value === "draft") {
      const saved = JSON.parse(readWorkspaceStorage("founder-os-finance-payment-drafts") ?? "[]") as object[];
      saved.unshift({ invoiceId: invoice.id, date, amount, method, account, reference, tds, notes, proof: proof?.name, savedAt: new Date().toISOString() });
      if (!(await saveWorkspaceStorage("founder-os-finance-payment-drafts", JSON.stringify(saved)))) return;
      flash("Payment saved as a draft.");
      return;
    }
    const deposit = accounts.find((row) => row.id === account);
    if (!deposit || !date) { flash("Choose an active deposit account and payment date."); return; }
    if (amount <= 0 || tds < 0 || amount + tds > invoice.balance) { flash("Payment and TDS must be within the invoice balance."); return; }
    if (saving) return;
    const input = { action: "payment", invoiceId: String(invoice.id), amount, date, accountId: account, method,
      reference: reference.trim() || undefined, withholding: tds, note: notes };
    const payload = JSON.stringify(input);
    if (request.current?.payload !== payload) request.current = { id: crypto.randomUUID(), payload };
    setSaving(true);
    try {
      await api("/workspaces/" + encodeURIComponent(orgSlug) + "/workflows/actions", "POST", { ...input, id: request.current.id });
      await refreshWorkspace();
      router.push(listPath);
    } catch (error) {
      flash(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return <main className="min-h-full bg-[#080909] px-3 py-3 text-white [&_button]:text-white sm:px-4 lg:px-[14px]">
    <p className="mb-2 text-[12px] text-white/60"><Link href={"/" + encodeURIComponent(orgSlug) + "/finance/dashboard"} className="text-emerald-300">Finance Dashboard</Link>&nbsp; / &nbsp;<Link href={listPath}>Invoices &amp; Receivables</Link>&nbsp; / &nbsp;<span className="text-white">Record Payment</span></p>
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-3"><Link data-workspace-button="secondary" href={listPath} className="rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 py-2 text-[12px]">←&nbsp; Back to Invoices</Link><h1 className="text-[23px] font-bold">Record Payment</h1></div><p className="mt-1 text-[13px] text-white/65">Log an incoming customer payment, allocate against open invoices, and update receivable balances.</p></div><div className="flex gap-2"><button data-workspace-button="secondary" form="payment-form" type="submit" name="action" value="draft" className="rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 py-2 text-[11px]">▧&nbsp; Save as Draft</button><button data-workspace-button="primary" form="payment-form" type="submit" name="action" value="apply" disabled={saving} className="rounded-[7px] bg-[#22bd91] px-3 py-2 text-[11px] font-medium text-[#05291d]">✓&nbsp; Record &amp; Apply Payment</button></div></header>
    <form id="payment-form" onSubmit={savePayment} className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.75fr)_minmax(310px,.9fr)]">
      <section className={panel + " p-4"}><h2 className="text-[14px] font-semibold">Payment Receipt &amp; Allocation Details</h2>
        <label className="mt-4 block text-[11px] font-medium">Customer / Client<select value={invoice.client} onChange={(event) => { const match = available.find((item) => item.client === event.target.value); if (match) { setInvoiceId(match.id); setFullBalance(true); setAmountText(""); } }} className={input}>{customers.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="mt-3 block text-[11px] font-medium">Select Open Invoice<select value={invoice.id} onChange={(event) => { setInvoiceId(event.target.value); setFullBalance(true); setAmountText(""); }} className={input}>{clientInvoices.map((item) => <option key={item.id} value={item.id}>{item.id} — {item.project} (Balance Due: {currency(item.balance)})</option>)}</select></label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-[11px] font-medium">
            Payment Date
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className={input} />
          </label>
          <div>
            <label className="block text-[11px] font-medium">
              Amount Received in INR
              <span className="relative block">
                <span className="pointer-events-none absolute left-3 top-[10px] text-white/50">₹</span>
                <input type="number" min="0.01" max={invoice.balance} step="0.01" value={amount} onChange={(event) => { setFullBalance(false); setAmountText(event.target.value); }} className={input + " pl-7"} />
              </span>
            </label>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Payment amount">
              <button
                type="button"
                aria-pressed={fullBalance}
                data-workspace-button={fullBalance ? "primary" : "secondary"}
                onClick={() => { setFullBalance(true); setAmountText(""); }}
                className="rounded px-2 py-1"
              >
                Full Balance
              </button>
              <button
                type="button"
                aria-pressed={!fullBalance}
                data-workspace-button={fullBalance ? "secondary" : "primary"}
                onClick={() => { setFullBalance(false); setAmountText(String(Math.round(invoice.balance / 2))); }}
                className="rounded px-2 py-1"
              >
                Partial Payment
              </button>
            </div>
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block text-[11px] font-medium">Payment Method<select value={method} onChange={(event) => setMethod(event.target.value)} className={input}>{["NEFT / RTGS Bank Transfer", "IMPS", "UPI", "Corporate Card", "Bank Transfer", "Cash"].map((item) => <option key={item}>{item}</option>)}</select></label><label className="block text-[11px] font-medium">Deposit To Account<select value={account} onChange={(event) => setAccount(event.target.value)} className={input}>{accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="block text-[11px] font-medium">Bank Reference / UTR Number<input value={reference} onChange={(event) => setReference(event.target.value)} className={input}/></label><div><div className="flex items-center justify-between"><label htmlFor="tds-amount" className="text-[11px] font-medium">TDS Deducted (Section 194J / 194C)</label><button type="button" role="switch" aria-checked={tdsOn} onClick={() => setTdsOn((value) => !value)} className={"relative h-[18px] w-[32px] rounded-full " + (tdsOn ? "bg-[#27c895]" : "bg-white/20")}><span className={"absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white " + (tdsOn ? "left-[16px]" : "left-[2px]")}/></button></div><div className="relative"><span className="absolute left-3 top-[9px] text-white/50">₹</span><input id="tds-amount" type="number" min="0" max={invoice.balance} step="0.01" disabled={!tdsOn} value={tdsOn ? tdsText : "0"} onChange={(event) => setTdsText(event.target.value)} className={input + " pl-7 disabled:opacity-50"}/></div></div></div>
        <label className="mt-3 block text-[11px] font-medium">Payment Notes<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 w-full rounded-[7px] border border-white/[.14] bg-[#151818] px-2.5 py-2 text-[12px] outline-none focus:border-[#32bd92]"/></label>
      </section>
      <aside className="grid gap-3"><section className={panel + " p-4"}><h2 className="text-[14px] font-semibold">Supporting Payment Proof</h2><input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 10 * 1024 * 1024) { flash("Payment proof must be 10 MB or smaller."); return; } setProof(file); }} className="hidden"/><button type="button" onClick={() => fileRef.current?.click()} className="mt-3 flex min-h-[140px] w-full flex-col items-center justify-center rounded-[8px] border border-dashed border-white/25 p-4 text-center hover:border-emerald-400/50"><span className="text-[26px] text-white/60">⇧</span><span className="mt-1 text-[12px]">{proof ? proof.name : "Drag & drop bank credit advice or UTR slip"}</span><span className="mt-1 text-[10px] text-white/50">{proof ? (proof.size / 1024).toFixed(0) + " KB · Click to replace" : "PDF, JPG, PNG up to 10MB"}</span>{!proof && <span data-workspace-button="secondary" className="mt-3 rounded-[6px] border border-white/[.14] px-3 py-1.5">Browse Files</span>}</button></section>
        <section className={panel + " p-4"}><h2 className="text-[14px] font-semibold">Receivable Settlement Summary</h2><dl className="mt-3 space-y-2 text-[11px]">{[["Invoice ID", invoice.id], ["Customer", invoice.client], ["Original Invoice Amount", currency(invoice.amount)], ["Previously Paid", currency(invoice.paidAmount)], ["Current Balance Due", currency(invoice.balance)], ["Payment Applied Now", currency(applied)]].map(([label, value]) => <div key={label} className="flex justify-between gap-2"><dt className="text-white/55">{label}</dt><dd className={label === "Payment Applied Now" ? "text-right text-emerald-300" : "text-right"}>{value}</dd></div>)}</dl><div className="mt-2 border-t border-white/[.12] pt-2"><div className="flex justify-between text-[11px]"><span className="text-white/55">Remaining Balance</span><strong>{currency(remaining)}</strong></div><div className="mt-2 flex justify-between text-[11px]"><span className="text-white/55">New Invoice Status</span><span className={"rounded-full px-2 py-1 text-[10px] " + (nextStatus === "Paid" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-200")}>{nextStatus}</span></div></div><div className="mt-4 flex justify-end gap-2"><Link data-workspace-button="secondary" href={listPath} className="inline-flex h-[30px] items-center rounded-[7px] border border-white/[.14] px-3 text-[11px]">Cancel</Link><button data-workspace-button="primary" type="submit" name="action" value="apply" disabled={saving} className="h-[30px] rounded-[7px] bg-[#22bd91] px-3 text-[11px] font-medium text-[#05291d]">Record &amp; Apply Payment</button></div></section></aside>
    </form>
    {notice && <div role="status" className="fixed bottom-4 right-4 z-50 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg">{notice}</div>}
  </main>;
}
