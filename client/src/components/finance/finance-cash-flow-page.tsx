"use client";

import { cashPeriodBounds, currency, financePeriodDays, financePeriodSummary, inFinancePeriod, useWorkspaceFinance } from "@/lib/workspace-finance";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";

type SeriesPoint = { label: string; inflow: number; outflow: number };
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";
const money = (amount: number) => `₹${Math.round(Math.abs(amount)).toLocaleString("en-IN")}`;
function curve(points: { x: number; y: number }[]) {
  if (points.length < 2) return "";
  return points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`;
    const previous = points[index - 1];
    const mid = (previous.x + point.x) / 2;
    return `${path} C ${mid} ${previous.y}, ${mid} ${point.y}, ${point.x} ${point.y}`;
  }, "");
}

function ToggleIcon({ name }: { name: "close" | "trend" }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">{name === "close" ? <path d="m6 6 12 12M18 6 6 18"/> : <path d="M3 17 9 11l4 4 8-9m-6 0h6v6"/>}</svg>;
}

export default function FinanceCashFlowPage() {
  const router = useRouter();
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [range, setRange] = useState("Last 30 Days");
  const finance = useWorkspaceFinance();
  const { cash } = finance;
  const [search, setSearch] = useState("");

  const { income, outgoing, netMovement, receivables, payables, series, transactions } = financePeriodSummary(finance, range);
  const periodStart = cashPeriodBounds(financePeriodDays(range)).start;
  const points: SeriesPoint[] = series.map((row) => ({ label: row.label, inflow: row.income / 100000, outflow: row.expenses / 100000 }));
  const inflows = transactions.filter((item) => item.kind === "Income").map((item) => ({ source: item.category, reference: item.reference || item.description, amount: Math.abs(item.amount), date: item.date, status: item.status }));
  const outflows = transactions.filter((item) => item.kind === "Expense").map((item) => ({ expense: item.description, category: item.category, amount: Math.abs(item.amount), submittedBy: item.verifiedBy || "", status: item.status }));
  const chartPoints = (() => {
    const width = 900; const top = 22; const bottom = 224; const maxValue = Math.max(1, ...points.flatMap((point) => [point.inflow, point.outflow]));
    const spacing = width / (points.length - 1);
    return points.map((point, index) => ({ x: index * spacing, inflowY: bottom - (point.inflow / maxValue) * (bottom - top), outflowY: bottom - (point.outflow / maxValue) * (bottom - top), ...point }));
  })();
  const inflowPath = curve(chartPoints.map((point) => ({ x: point.x, y: point.inflowY })));
  const outflowPath = curve(chartPoints.map((point) => ({ x: point.x, y: point.outflowY })));
  const inflowArea = `${inflowPath} L 900 224 L 0 224 Z`;
  const outflowArea = `${outflowPath} L 900 224 L 0 224 Z`;
  const normalizedSearch = search.trim().toLowerCase();
  const filteredInflows = inflows.filter((item) => `${item.source} ${item.reference} ${item.status}`.toLowerCase().includes(normalizedSearch));
  const filteredOutflows = outflows.filter((item) => `${item.expense} ${item.category} ${item.submittedBy} ${item.status}`.toLowerCase().includes(normalizedSearch));
  const cashAccounts = cash.accounts;


  return <div className="w-full min-w-0 px-3 pb-6 pt-4 sm:px-4 lg:px-[17px]">
    <style jsx global>{`
      @keyframes cashflow-draw { to { stroke-dashoffset: 0; } }
      @keyframes cashflow-rise { from { opacity: .05; transform: scaleY(.05); } to { opacity: 1; transform: scaleY(1); } }
      .cashflow-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: cashflow-draw 1.4s ease-out forwards; }
      .cashflow-area { transform-origin: bottom; animation: cashflow-rise .8s ease-out both; }
      @media (prefers-reduced-motion: reduce) { .cashflow-line,.cashflow-area { animation: none; stroke-dashoffset: 0; transform: none; opacity: 1; } }
    `}</style>
    <header className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><div className="mb-1 text-[12px] text-white/55">Finance Dashboard <span className="mx-1">/</span><span className="text-white/80">Cash Flow</span></div><h1 className="text-[23px] font-bold tracking-tight sm:text-[26px]">Cash Flow Overview</h1><p className="mt-0.5 text-[13px] text-white/60">Track net cash movement and liquidity across your operating accounts.</p></div><div className="flex items-center gap-2"><input aria-label="Search cash flow records" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cash flow records..." className="hidden h-9 w-52 rounded-lg border border-white/[.13] bg-[#171a1c] px-3 text-[12px] text-white outline-none placeholder:text-white/45 lg:block"/><select value={range} onChange={(event) => setRange(event.target.value)} aria-label="Cash flow date range" className="h-9 rounded-lg border border-white/[.13] bg-[#171a1c] px-3 text-[13px] text-white"><option>Last 30 Days</option><option>Last 90 Days</option><option>Last 365 Days</option></select><button data-workspace-button="primary" onClick={() => router.push(`/${encodeURIComponent(orgSlug)}/finance/cash-flow/forecast`)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-3 text-[13px] font-semibold text-white hover:brightness-110"><ToggleIcon name="trend"/>Forecast</button></div></header>
    <section className={`${panel} p-3 sm:p-4`}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-[18px] font-medium">Direct Cash Flow (Cash In vs. Cash Out)</h2><div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]"><span>Cash Outflow: <b className="text-violet-300">{currency(outgoing)}</b></span><span>Cash Inflow: <b className="text-emerald-300">+{currency(income)}</b></span><span>Net Movement: <b className={netMovement >= 0 ? "text-emerald-300" : "text-red-300"}>{netMovement >= 0 ? "+" : "-"}{currency(Math.abs(netMovement))}</b></span></div></div><div className="mt-2 flex gap-4 text-[12px] text-white/60"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-400"/>Total Cash Inflow</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-violet-400"/>Total Cash Outflow</span></div><div className="mt-1 h-[220px] w-full"><svg viewBox="0 0 900 235" preserveAspectRatio="none" role="img" aria-label={`Cash inflow and outflow chart for ${range}`} className="h-full w-full overflow-visible"><defs><linearGradient id="cashflow-in" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#37d6a0" stopOpacity=".8"/><stop offset="100%" stopColor="#37d6a0" stopOpacity=".04"/></linearGradient><linearGradient id="cashflow-out" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#a777ed" stopOpacity=".78"/><stop offset="100%" stopColor="#a777ed" stopOpacity=".04"/></linearGradient></defs><path className="cashflow-area" d={inflowArea} fill="url(#cashflow-in)"/><path className="cashflow-line" pathLength="1" d={inflowPath} fill="none" stroke="#52d5a7" strokeWidth="2.2"/><path className="cashflow-area" d={outflowArea} fill="url(#cashflow-out)"/><path className="cashflow-line" pathLength="1" d={outflowPath} fill="none" stroke="#a982ed" strokeWidth="2.2"/><path d="M0 224H900" stroke="white" strokeOpacity=".14"/>{chartPoints.map((point) => <text key={point.label} x={point.x} y="234" textAnchor={point.x === 0 ? "start" : point.x > 850 ? "end" : "middle"} fill="white" fillOpacity=".55" fontSize="12">{point.label}</text>)}</svg></div></section>

    <section className="my-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
      { title: "Total Receivables", amount: currency(receivables), badge: "Open", tone: "blue" },
      { title: "Payables", amount: currency(payables), badge: "Due", tone: "amber" },
      { title: "Total Expenses", amount: currency(outgoing), badge: "Recorded", tone: "red" },
      { title: "Total Income", amount: currency(income), badge: "Recorded", tone: "green" },
    ].map((item) => <article key={item.title} className={`${panel} flex min-h-[76px] items-start justify-between gap-2 p-2.5`}><div><p className="text-[12px] text-white/70">{item.title}</p><p className="mt-1 text-[21px] font-semibold leading-6">{item.amount}</p></div><span className={`mt-0.5 rounded-full px-2 py-0.5 text-[10px] ${item.tone === "blue" ? "bg-blue-500/15 text-blue-300" : item.tone === "amber" ? "bg-amber-500/15 text-amber-300" : item.tone === "red" ? "bg-red-500/15 text-red-300" : "bg-emerald-500/15 text-emerald-300"}`}>{item.badge}</span></article>)}</section>

    <div className="grid gap-2.5 xl:grid-cols-2"><section className={`${panel} overflow-hidden p-3`}><h2 className="text-[17px] font-medium">Major Cash Inflow Sources</h2><div className="mt-2 grid grid-cols-[80px_minmax(110px,1fr)_90px_62px_auto] gap-2 border-b border-white/10 px-2 py-2 text-[11px] text-white/55"><span>Source</span><span>Reference</span><span className="text-right">Amount</span><span>Date</span><span>Status</span></div><div className="divide-y divide-white/10">{filteredInflows.slice(0, 5).map((item, index) => <div key={`${item.reference}-${index}`} className="grid min-h-[38px] grid-cols-[80px_minmax(110px,1fr)_90px_62px_auto] items-center gap-2 px-2 text-[12px]"><span>{item.source}</span><span className="truncate">{item.reference}</span><span className="whitespace-nowrap text-right text-emerald-300">+{money(item.amount)}</span><span>{item.date}</span><span className="justify-self-end rounded-full bg-emerald-500/15 px-2 py-1 text-[10px] text-emerald-300">{item.status}</span></div>)}{filteredInflows.length === 0 && <p className="py-5 text-center text-xs text-white/50">No matching inflows.</p>}</div></section>
      <section className={`${panel} overflow-hidden p-3`}><h2 className="text-[17px] font-medium">Major Cash Outflow Categories</h2><div className="mt-2 grid grid-cols-[minmax(100px,1fr)_minmax(110px,1fr)_80px_100px_auto] gap-2 border-b border-white/10 px-2 py-2 text-[11px] text-white/55"><span>Expense</span><span>Category</span><span className="text-right">Amount</span><span>Submitted By</span><span>Status</span></div><div className="divide-y divide-white/10">{filteredOutflows.slice(0, 5).map((item) => <div key={`${item.expense}-${item.submittedBy}`} className="grid min-h-[38px] grid-cols-[minmax(100px,1fr)_minmax(110px,1fr)_80px_100px_auto] items-center gap-2 px-2 text-[12px]"><span className="truncate">{item.expense}</span><span className="truncate">{item.category}</span><span className="whitespace-nowrap text-right text-red-300">-{money(item.amount)}</span><span className="truncate">{item.submittedBy}</span><span className={`justify-self-end rounded-full px-2 py-1 text-[10px] ${item.status === "Completed" ? "bg-red-500/15 text-red-300" : "bg-amber-500/15 text-amber-300"}`}>{item.status}</span></div>)}{filteredOutflows.length === 0 && <p className="py-5 text-center text-xs text-white/50">No matching outflows.</p>}</div></section></div>

    <section className={`${panel} mt-2.5 overflow-hidden p-3`}><h2 className="text-[17px] font-medium">Account-wise Cash Flow</h2><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-[12px]"><thead><tr className="border-b border-white/10 text-white/55"><th className="px-2 py-2 font-medium">Account</th><th className="px-2 py-2 text-right font-medium">Opening Bal</th><th className="px-2 py-2 text-right font-medium">Total In</th><th className="px-2 py-2 text-right font-medium">Total Out</th><th className="px-2 py-2 text-right font-medium">Net</th><th className="px-2 py-2 text-right font-medium">Closing Bal</th></tr></thead><tbody>{cashAccounts.map((account) => { const movements = cash.movements.filter((item) => [item.accountId, item.fromId, item.toId].includes(account.id) && inFinancePeriod(item.date, financePeriodDays(range)));
      const amounts = movements.map((item) => Math.round((item.toId === account.id ? Math.abs(item.amount) : item.fromId === account.id ? -Math.abs(item.amount) : item.amount) * 100));
      const totalIn = amounts.reduce((sum, item) => sum + Math.max(0, item), 0) / 100;
      const totalOut = amounts.reduce((sum, item) => sum + Math.max(0, -item), 0) / 100;
      const net = (Math.round(totalIn * 100) - Math.round(totalOut * 100)) / 100;
      const closing = account.balance;
      const opening = (Math.round(closing * 100) - Math.round(net * 100)) / 100; return <tr key={account.id} className="border-b border-white/[.08]"><td className="px-2 py-2">{account.name}</td><td className="whitespace-nowrap px-2 py-2 text-right">{account.openingBalanceDate && Date.parse(account.openingBalanceDate) <= periodStart ? currency(opening) : "Unavailable"}</td><td className="whitespace-nowrap px-2 py-2 text-right text-emerald-300">+{currency(totalIn)}</td><td className="whitespace-nowrap px-2 py-2 text-right text-red-300">−{currency(totalOut)}</td><td className="whitespace-nowrap px-2 py-2 text-right text-emerald-300">{currency(net)}</td><td className="whitespace-nowrap px-2 py-2 text-right">{money(closing)}</td></tr>; })}</tbody></table></div></section>

  </div>;
}
