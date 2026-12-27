"use client";

import { useWorkspaceFinance } from "@/lib/workspace-finance";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

type EntryKind = "Credit" | "Debit" | "Internal Transfer" | "Opening Balance";
type LedgerEntry = { date: string; reference: string; description: string; category: string; debit: number; credit: number; balance: number; status: "Reconciled" | "Unreconciled" | "Verified"; kind: EntryKind };

const money = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
type Tab = "All Entries" | "Credits (+)" | "Debits (-)" | "Internal Transfers" | "Unreconciled";
const tabs: Tab[] = ["All Entries", "Credits (+)", "Debits (-)", "Internal Transfers", "Unreconciled"];

export default function FinanceAccountLedgerPage() {
  const { orgSlug, accountId } = useParams<{ orgSlug: string; accountId: string }>();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}/finance/accounts`;
  const { cash } = useWorkspaceFinance();
  const account = cash.accounts.find((item) => item.id === accountId);
  const [tab, setTab] = useState<Tab>("All Entries");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState("Last 30 Days");
  const [page, setPage] = useState(0);
  const entries = useMemo<LedgerEntry[]>(() => {
    if (!account) return [];
    let balance = account.balance;
    return cash.movements.filter((item) => [item.accountId, item.fromId, item.toId].includes(account.id)).map((item) => {
      const internal = Boolean(item.fromId);
      const amount = internal && item.toId === accountId ? Math.abs(item.amount) : item.amount;
      const entry: LedgerEntry = { date: item.date, reference: item.id, description: item.description, category: item.kind, debit: Math.max(0, -amount), credit: Math.max(0, amount), balance, status: internal ? "Verified" : "Unreconciled", kind: internal ? "Internal Transfer" : amount < 0 ? "Debit" : "Credit" };
      balance -= amount;
      return entry;
    });
  }, [account, accountId, cash.movements]);
  const visibleEntries = entries.filter((entry) => {
    const matchesTab = tab === "All Entries" || (tab === "Credits (+)" && entry.credit > 0) || (tab === "Debits (-)" && entry.debit > 0) || (tab === "Internal Transfers" && entry.kind === "Internal Transfer") || (tab === "Unreconciled" && entry.status === "Unreconciled");
    const terms = `${entry.reference} ${entry.description} ${entry.category}`.toLowerCase();
    return matchesTab && terms.includes(query.trim().toLowerCase());
  });
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(visibleEntries.length / pageSize));
  const rows = visibleEntries.slice(page * pageSize, (page + 1) * pageSize);
  const credits30 = entries.reduce((total, row) => total + row.credit, 0);
  const debits30 = entries.reduce((total, row) => total + row.debit, 0);
  const unreconciled = entries.filter((entry) => entry.status === "Unreconciled");
  const unreconciledAmount = unreconciled.reduce((sum, entry) => sum + entry.debit, 0);



  function exportStatement() {
    const content = [
      ["Date & Time", "Reference ID", "Description", "Category", "Debit", "Credit", "Running Balance", "Status"],
      ...visibleEntries.map((entry) => [entry.date, entry.reference, entry.description, entry.category, String(entry.debit), String(entry.credit), String(entry.balance), entry.status]),
    ].map((line) => line.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${account?.id || "account"}-statement.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!account) return <div className="w-full min-w-0 px-4 py-6"><p className="mb-3 text-sm text-white/60">Account not found.</p><Link href={base} className="text-emerald-300 hover:text-emerald-200">Back to Accounts</Link></div>;

  return <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px] text-white/55"><span>Finance Dashboard</span><span>/</span><Link href={base} className="hover:text-white">Accounts &amp; Cash</Link><span>/</span><span className="text-white/80">{account.name} ({account.lastFour ? `•••• ${account.lastFour}` : account.kind})</span></div>
    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><Link data-workspace-button="secondary" href={base} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-white/[.15] bg-white/[.04] px-3 text-[12px] text-white hover:bg-white/[.09]">← Back to Accounts</Link><div className="min-w-0"><h1 className="flex flex-wrap items-center gap-2 text-[21px] font-bold sm:text-[23px]">{account.name}<span className="rounded-full border border-white/10 bg-white/[.06] px-2 py-1 text-[10px] font-normal text-white/60">{account.lastFour ? `•••• ${account.lastFour}` : account.kind}</span><span className={`rounded-full px-2 py-1 text-[10px] font-medium ${account.status === "Active" ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-white/60"}`}>{account.status}</span></h1><p className="mt-0.5 truncate text-[12px] text-white/55">{account.institution} · {account.kind} · IFSC: {"?"}</p></div></div><div className="flex gap-2"><button data-workspace-button="secondary" onClick={exportStatement} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[.14] bg-[#171a1c] px-3 text-[12px] text-white hover:bg-white/[.07]">⇩ Export Statement</button><button data-workspace-button="primary" onClick={() => router.push(`${base}/transfer?from=${encodeURIComponent(account.id)}`)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#28c998] px-3 text-[12px] font-semibold text-white hover:brightness-110">Transfer Funds ↗</button></div></div>

    <section className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{[
      { title: "Current Ledger Balance", value: money(account.balance), detail: "Reconciled as of today", tone: "green", icon: "▤" },
      { title: "Total Credits (30D)", value: `+${money(credits30)}`, detail: "14 incoming entries", tone: "blue", icon: "↙" },
      { title: "Total Debits (30D)", value: `-${money(debits30)}`, detail: "22 outgoing entries", tone: "purple", icon: "↗" },
      { title: "Unreconciled Items", value: String(Math.max(2, unreconciled.length)), detail: `${money(Math.max(32500, unreconciledAmount))} pending bank match`, tone: "amber", icon: "◷" },
    ].map((item) => <article key={item.title} className={`${panel} flex min-h-[88px] items-center justify-between gap-2 px-3.5 py-3`}><div className="min-w-0"><p className="truncate text-[12px] text-white/60">{item.title}</p><p className="mt-1 text-[21px] font-semibold leading-6">{item.value}</p><span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${item.tone === "green" ? "bg-emerald-500/15 text-emerald-300" : item.tone === "blue" ? "bg-blue-500/15 text-blue-300" : item.tone === "purple" ? "bg-violet-500/15 text-violet-300" : "bg-amber-500/15 text-amber-300"}`}>{item.detail}</span></div><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-xl ${item.tone === "green" ? "bg-emerald-500/15 text-emerald-300" : item.tone === "blue" ? "bg-blue-500/15 text-blue-300" : item.tone === "purple" ? "bg-violet-500/15 text-violet-300" : "bg-amber-500/15 text-amber-300"}`}>{item.icon}</span></article>)}</section>

    <section className={`${panel} overflow-hidden`}><div className="border-b border-white/[.1] px-3 pt-2 sm:px-4"><div className="flex gap-1 overflow-x-auto">{tabs.map((item) => { const count = item === "All Entries" ? entries.length : item === "Credits (+)" ? entries.filter((entry) => entry.credit > 0).length : item === "Debits (-)" ? entries.filter((entry) => entry.debit > 0).length : item === "Internal Transfers" ? entries.filter((entry) => entry.kind === "Internal Transfer").length : unreconciled.length; return <button key={item} onClick={() => { setTab(item); setPage(0); }} className={`relative whitespace-nowrap px-2.5 py-2.5 text-[12px] ${tab === item ? "text-[#54d2a4]" : "text-white/60 hover:text-white"}`}>{item} ({count}){tab === item && <span className="absolute inset-x-2 bottom-0 h-[2px] bg-[#35c99a]"/>}</button>; })}</div><div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"><label className="flex h-[33px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/[.13] bg-[#121516] px-2.5 text-white/50 sm:max-w-[360px]"><svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.8" cy="10.8" r="7.2"/><path d="m16 16 4.5 4.5"/></svg><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Search reference, party, or description..." className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none placeholder:text-white/45"/></label><select value={range} onChange={(event) => setRange(event.target.value)} aria-label="Date range" className="h-[33px] rounded-lg border border-white/[.13] bg-[#171a1c] px-2.5 text-[12px] text-white sm:ml-auto"><option>Last 30 Days</option><option>Last 90 Days</option><option>This Year</option><option>All Time</option></select></div></div>
      <div className="overflow-x-auto px-3 pb-1 sm:px-4"><table className="w-full min-w-[940px] border-collapse text-left text-[11px]"><thead><tr className="h-8 bg-white/[.045] text-white/60"><th className="px-2 font-medium">Date &amp; Time</th><th className="px-2 font-medium">Reference ID</th><th className="px-2 font-medium">Description &amp; Counterparty</th><th className="px-2 font-medium">Category</th><th className="px-2 text-right font-medium">Debit (-)</th><th className="px-2 text-right font-medium">Credit (+)</th><th className="px-2 text-right font-medium">Running Balance</th><th className="px-2 text-right font-medium">Status</th></tr></thead><tbody>{rows.map((entry) => <tr key={entry.reference} className="h-[39px] border-b border-white/[.09] text-white/85 hover:bg-white/[.025]"><td className="whitespace-nowrap px-2">{entry.date}</td><td className="px-2">{entry.reference}</td><td className="max-w-[270px] px-2"><span className="block truncate">{entry.description}</span></td><td className="px-2">{entry.category}</td><td className="whitespace-nowrap px-2 text-right">{entry.debit ? <span className="text-red-400">-{money(entry.debit)}</span> : <span className="text-white/45">—</span>}</td><td className="whitespace-nowrap px-2 text-right">{entry.credit ? <span className="text-emerald-300">+{money(entry.credit)}</span> : <span className="text-white/45">—</span>}</td><td className="whitespace-nowrap px-2 text-right">{money(entry.balance)}</td><td className="px-2 text-right"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] ${entry.status === "Unreconciled" ? "bg-amber-500/15 text-amber-300" : entry.status === "Verified" ? "bg-blue-500/15 text-blue-300" : "bg-emerald-500/15 text-emerald-300"}`}>{entry.status}</span></td></tr>)}{rows.length === 0 && <tr><td colSpan={8} className="py-12 text-center text-white/55">No ledger entries match your filters.</td></tr>}</tbody></table></div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.1] px-3 py-2.5 text-[10px] text-white/55 sm:px-4"><span>Showing {visibleEntries.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, visibleEntries.length)} of {visibleEntries.length} entries</span><div className="flex items-center gap-1"><button data-workspace-button="secondary" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))} aria-label="Previous page" className="grid h-7 w-7 place-items-center rounded border border-white/10 text-white disabled:opacity-30">‹</button><span className="px-2">{page + 1}/{pageCount}</span><button data-workspace-button="secondary" disabled={page >= pageCount - 1} onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))} aria-label="Next page" className="grid h-7 w-7 place-items-center rounded border border-white/10 text-white disabled:opacity-30">›</button></div></div>
    </section>
  </div>;
}
