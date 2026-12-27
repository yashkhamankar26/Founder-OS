"use client";

import { readWorkspaceStorage, removeWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";

type BankEntry = { id: string; date: string; description: string; reference: string; amount: number; ledgerRef?: string; ledgerDescription?: string; confidence?: number; status: "Suggested" | "Unmatched" | "Discrepancy" | "Matched"; accountId: string };
type HistoryEntry = { date: string; bankEntry: string; matchedRecord: string; amount: number; status: string; reconciledBy: string };
type ReconciliationData = { entries: BankEntry[]; history: HistoryEntry[]; imported?: string[] };
type Account = { id: string; name: string; lastFour?: string; status?: string; kind?: string; institution?: string };

const dataKey = "founder-os-finance-reconciliation";
const accountsKey = "founder-os-finance-cash-accounts";
const defaultAccounts: Account[] = [];
const defaultData: ReconciliationData = { entries: [], history: [] };
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";
const inputClass = "mt-1.5 h-[39px] w-full rounded-lg border border-white/[.14] bg-[#202326] px-3 text-[13px] text-white outline-none placeholder:text-white/45 focus:border-[#31c99b] focus:ring-1 focus:ring-[#31c99b]/20";
const money = (amount: number) => `${amount < 0 ? "-" : "+"}₹${Math.abs(Math.round(amount)).toLocaleString("en-IN")}`;

function Icon({ name, className = "h-5 w-5" }: { name: "bank" | "ledger" | "calendar" | "scale" | "check" | "close" | "clock" | "alert" | "bars"; className?: string }) {
  const paths = {
    bank: <><path d="m3 9 9-6 9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M2 18h20"/></>,
    ledger: <><path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/></>,
    calendar: <><path d="M7 3v4m10-4v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z"/></>,
    scale: <><path d="M12 3v18m-7 0h14M5 7h14M7 7l-4 7h8L7 7Zm10 0-4 7h8l-4-7Z"/></>,
    check: <><path d="m5 12 4 4L19 6"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    alert: <><path d="m10.3 3.8-8 14A2 2 0 0 0 4 20.8h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3h.01"/></>,
    bars: <><path d="M4 20V11h4v9m4 0V5h4v15m4 0V8h2v12"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>;
}

export default function FinanceCreateAdjustmentPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const backUrl = `/${encodeURIComponent(orgSlug)}/finance/reconciliation`;
  const entryId = search.get("entry") || "bank-1";
  const [accounts, setAccounts] = useState<Account[]>(defaultAccounts);
  const [data, setData] = useState<ReconciliationData>(defaultData);
  const [ready, setReady] = useState(false);
  const [type, setType] = useState("");
  const [accountId, setAccountId] = useState("");
  const [date, setDate] = useState("2026-12-02");
  const [amount, setAmount] = useState("75000");
  const [ledgerAccount, setLedgerAccount] = useState("");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const savedData = readWorkspaceStorage(dataKey);
        if (savedData) setData(JSON.parse(savedData) as ReconciliationData);
        const savedAccounts = readWorkspaceStorage(accountsKey);
        if (savedAccounts) {
          const parsed = JSON.parse(savedAccounts) as { accounts?: Account[] };
          if (parsed.accounts?.length) setAccounts(parsed.accounts);
        }
      } catch {
        removeWorkspaceStorage(dataKey);
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const entry = data.entries.find((item) => item.id === entryId) || data.entries[0];
  const account = accounts.find((item) => item.id === accountId) || accounts[0];
  const bankAccount = accounts.find((item) => item.id === entry?.accountId) || account;
  const parsedAmount = Number(amount.replaceAll(",", "")) || 0;
  const matchedCount = 108 + data.history.length;
  const dateValue = (() => {
    if (!entry?.date) return "2026-12-02";
    const parsed = new Date(entry.date);
    return Number.isNaN(parsed.getTime()) ? "2026-12-02" : parsed.toISOString().slice(0, 10);
  })();

  useEffect(() => {
    if (!ready || !entry) return;
    const timer = window.setTimeout(() => {
      setAccountId(entry.accountId);
      setDate(dateValue);
      setAmount(String(Math.abs(entry.amount)));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ready, entry, dateValue]);

  async function createAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry) { setError("The selected bank entry could not be found."); return; }
    if (!type || !accountId || !ledgerAccount || !date || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !description.trim()) {
      setError("Complete all required adjustment details before saving."); return;
    }
    const adjustmentId = reference.trim() || `ADJ-${Date.now().toString().slice(-5)}`;
    const historyEntry: HistoryEntry = { date: entry.date, bankEntry: entry.reference, matchedRecord: `${adjustmentId} — ${ledgerAccount} · ${description.trim()}`, amount: entry.amount, status: "Adjustment", reconciledBy: "Finance Manager" };
    const updated: ReconciliationData = {
      ...data,
      entries: data.entries.map((item) => item.id === entry.id ? { ...item, accountId, status: "Matched" } : item),
      history: [historyEntry, ...data.history],
    };
    if (!(await saveWorkspaceStorage(dataKey, JSON.stringify(updated)))) return;
    setData(updated);
    setError("");
    setNotice("Adjustment recorded. Returning to reconciliation…");
    window.setTimeout(() => router.push(backUrl), 600);
  }

  if (!entry) return <div className="w-full min-w-0 px-4 py-8 text-sm text-white/60"><p>Bank statement entry not found.</p><Link href={backUrl} className="mt-3 inline-block text-emerald-300">Back to Reconciliation</Link></div>;

  return <div className="w-full min-w-0 px-3 pb-8 pt-4 sm:px-4 lg:px-[17px]">
    <div className="mb-5 flex items-center gap-4"><Link data-workspace-button="secondary" href={backUrl} aria-label="Back to Reconciliation" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#191c1e] text-white hover:bg-white/[.08]"><span className="text-[24px] leading-none">←</span></Link><div><div className="mb-1 text-[12px] text-white/55">Finance Dashboard <span className="mx-1">/</span><Link href={backUrl} className="hover:text-white">Reconciliation</Link><span className="mx-1">/</span><span className="text-white/80">Create Adjustment</span></div><h1 className="text-[24px] font-bold tracking-tight sm:text-[27px]">Create Adjustment</h1><p className="mt-0.5 text-[14px] text-white/70">Record a manual adjustment to resolve a reconciliation difference.</p></div></div>
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-200">{error}</p>}
    {notice && <p role="status" className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200">{notice}</p>}
    <form onSubmit={createAdjustment} className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.18fr)_minmax(390px,1fr)]">
      <section className={`${panel} p-4 sm:p-[18px]`}><h2 className="text-[19px] font-semibold">Adjustment Details</h2><p className="mt-0.5 text-[13px] text-white/65">Enter the details for the reconciliation adjustment.</p>
        <label className="mt-4 block text-[14px] font-semibold">Adjustment Type <b className="text-red-400">*</b><span className="relative mt-1.5 block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/65"><Icon name="scale"/></span><select autoFocus required value={type} onChange={(event) => setType(event.target.value)} className={`${inputClass} pl-10`}><option value="">Select Adjustment Type</option>{["Bank Charges", "Timing Difference", "Interest Income", "Transaction Fee", "Data Correction", "Other Adjustment"].map((item) => <option key={item}>{item}</option>)}</select></span></label>
        <label className="mt-4 block text-[14px] font-semibold">Account <b className="text-red-400">*</b><span className="relative mt-1.5 block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/65"><Icon name="bank"/></span><select required value={accountId} onChange={(event) => setAccountId(event.target.value)} className={`${inputClass} pl-10`}>{accounts.filter((item) => item.kind === "Bank" && item.status !== "Locked").map((item) => <option key={item.id} value={item.id}>{item.name} {item.lastFour ? `•••• ${item.lastFour}` : ""}</option>)}</select></span></label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="block text-[14px] font-semibold">Adjustment Date <b className="text-red-400">*</b><span className="relative mt-1.5 block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/65"><Icon name="calendar"/></span><input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className={`${inputClass} pl-10`}/></span></label><label className="block text-[14px] font-semibold">Amount <b className="text-red-400">*</b><span className="relative mt-1.5 block"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/65">₹</span><input required type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className={`${inputClass} pl-8`}/></span></label></div>
        <label className="mt-4 block text-[14px] font-semibold">Ledger Account <b className="text-red-400">*</b><span className="relative mt-1.5 block"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/65"><Icon name="ledger"/></span><select required value={ledgerAccount} onChange={(event) => setLedgerAccount(event.target.value)} className={`${inputClass} pl-10`}><option value="">Select Ledger Account</option>{["Bank Charges", "Client Revenue", "Software & Cloud Expense", "Vendor Services", "Interest Income", "Suspense / Clearing Account", "Other Adjustment"].map((item) => <option key={item}>{item}</option>)}</select></span></label>
        <label className="mt-4 block text-[14px] font-semibold">Reference Number <span className="font-normal text-white/50">(Optional)</span><span className="relative mt-1.5 block"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/55">#</span><input maxLength={40} value={reference} onChange={(event) => setReference(event.target.value)} className={`${inputClass} pl-9`} placeholder="e.g. ADJ-001"/></span></label>
        <label className="mt-4 block text-[14px] font-semibold">Adjustment Description <b className="text-red-400">*</b><textarea required maxLength={250} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-white/[.14] bg-[#202326] px-3 py-2.5 text-[13px] text-white outline-none placeholder:text-white/45 focus:border-[#31c99b]" placeholder="e.g. Record bank charges, timing difference, or other reconciling item..."/><span className="mt-1 block text-right text-[11px] text-white/50">{description.length} / 250</span></label>
      </section>
      <div className="space-y-3"><section className={`${panel} p-4`}><h2 className="text-[19px] font-semibold">Related Bank Entry</h2><p className="mt-0.5 text-[13px] text-white/65">The bank statement entry you are adjusting.</p><div className="mt-3 flex items-center gap-3 rounded-xl border border-white/[.12] bg-[#191c1e] p-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-500/15 text-blue-300"><Icon name="bank" className="h-7 w-7"/></span><span className="min-w-0 flex-1"><b className="block truncate text-[16px]">{entry.reference}</b><small className="text-[13px] text-white/65">{entry.date} &nbsp;|&nbsp; {bankAccount?.name ?? "Bank Account"} {bankAccount?.lastFour ? `•••• ${bankAccount.lastFour}` : ""}</small></span><b className={`shrink-0 text-[16px] ${entry.amount >= 0 ? "text-emerald-400" : "text-red-400"}`}>{money(entry.amount)}</b></div></section>
        <section className={`${panel} p-4`}><h2 className="text-[19px] font-semibold">Match Context</h2><p className="mt-0.5 text-[13px] text-white/65">Why an adjustment is needed for this entry.</p><div className="mt-3 overflow-hidden rounded-lg border border-white/[.12]"><div className="flex justify-between gap-2 border-b border-white/10 px-3 py-2.5 text-[13px]"><span className="text-white/65">Current Status</span><span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-300">{entry.status === "Suggested" ? "Unmatched" : entry.status}</span></div><div className="flex justify-between gap-2 border-b border-white/10 px-3 py-2.5 text-[13px]"><span className="text-white/65">Bank Amount</span><b className={entry.amount >= 0 ? "text-emerald-400" : "text-red-400"}>{money(entry.amount)}</b></div><div className="grid grid-cols-[minmax(100px,.65fr)_minmax(0,1fr)] gap-3 border-b border-white/10 px-3 py-2.5 text-[13px]"><span className="text-white/65">Suggested Match</span><span>{entry.ledgerRef ? `${entry.ledgerRef} • ${entry.ledgerDescription || "Ledger record"}` : "No suggested ledger match"}</span></div><div className="flex justify-between gap-2 px-3 py-2.5 text-[13px]"><span className="text-white/65">Match Confidence</span><b className={entry.confidence ? "text-emerald-400" : "text-amber-300"}>{entry.confidence ? `${entry.confidence}% (Exact Match)` : "Requires manual review"}</b></div></div></section>
        <section className={`${panel} p-4`}><h2 className="text-[19px] font-semibold">Adjustment Impact</h2><p className="mt-0.5 text-[13px] text-white/65">How this adjustment will affect the reconciliation.</p><div className="mt-3 divide-y divide-white/10 text-[13px]"><div className="flex items-center gap-3 py-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-[#08231b]"><Icon name="check" className="h-4 w-4"/></span><span>Entry will be marked as</span><b className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-emerald-300">Matched</b></div><div className="flex justify-between py-2"><span className="flex items-center gap-2"><Icon name="bars" className="h-4 w-4 text-white/55"/>Total Entries</span><span>{112 + data.entries.length}</span></div><div className="flex justify-between py-2"><span className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-emerald-400"/>Matched Entries</span><span>108 <b className="px-2 text-white/55">→</b><b className="text-emerald-400">{matchedCount + 1}</b></span></div><div className="flex justify-between py-2"><span className="flex items-center gap-2"><Icon name="clock" className="h-4 w-4 text-white/60"/>Unmatched Entries</span><span>8 <b className="px-2 text-white/55">→</b><b className="text-emerald-400">7</b></span></div><div className="flex justify-between py-2"><span className="flex items-center gap-2"><Icon name="alert" className="h-4 w-4 text-amber-400"/>Discrepancies</span><span>4 <b className="px-2 text-white/55">→</b><b className="text-emerald-400">3</b></span></div></div></section>
      </div>
      <div className="flex justify-end gap-2 xl:col-span-2"><Link data-workspace-button="secondary" href={backUrl} className="inline-flex h-10 items-center rounded-lg border border-white/[.16] bg-white/[.035] px-5 text-[14px] font-medium text-white hover:bg-white/[.08]">Cancel</Link><button data-workspace-button="primary" type="submit" disabled={!ready} className="inline-flex h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#27c997] to-[#15b982] px-5 text-[14px] font-semibold text-white hover:brightness-110 disabled:opacity-60"><Icon name="check"/>Create Adjustment</button></div>
    </form>
  </div>;
}
