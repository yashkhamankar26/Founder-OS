"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { cashSeries, useWorkspaceFinance } from "@/lib/workspace-finance";
import { refreshWorkspace } from "@/lib/workspace-state";

const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#111415)] shadow-[0_5px_18px_rgba(0,0,0,.18)]";
const money = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;
const cardTones: Record<string, string> = {
  emerald: "bg-emerald-500/15 text-emerald-300",
  rose: "bg-rose-500/15 text-rose-300",
  blue: "bg-blue-500/15 text-blue-300",
};

export default function FinanceCashFlowForecastPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [months, setMonths] = useState(3);
  const { cash, transactions } = useWorkspaceFinance();
  const actuals = cashSeries(transactions, 90, 3);
  const inflow = actuals.reduce((total, row) => total + row.income, 0) / 3;
  const outflow = actuals.reduce((total, row) => total + row.expenses, 0) / 3;
  const current = cash.accounts.reduce((total, row) => total + row.balance, 0);
  const rows = Array.from({ length: months }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() + index + 1);
    const period = date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    const net = inflow - outflow;
    return { period, inflow, outflow, net, closing: current + (index + 1) * net };
  });
  const totalIn = rows.reduce((total, row) => total + row.inflow, 0);
  const totalOut = rows.reduce((total, row) => total + row.outflow, 0);
  const totalNet = totalIn - totalOut;
  const closing = rows.at(-1)?.closing ?? current;
  function drivers(kind: "Income" | "Expense") {
    const totals = new Map<string, number>();
    for (const row of transactions) if (row.kind === kind && row.status === "Completed") totals.set(row.category, (totals.get(row.category) || 0) + Math.abs(row.amount));
    return [...totals].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, value]) => ({ name, value }));
  }
  const cashTop = drivers("Income");
  const outTop = drivers("Expense");
  const maxBalance = Math.max(1, ...rows.map((row) => Math.max(row.closing, row.outflow)));

  return <main className="w-full min-w-0 space-y-3 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]">
    <style jsx global>{`@keyframes forecast-grow{from{opacity:0;transform:scaleY(.04)}to{opacity:1;transform:scaleY(1)}}@keyframes forecast-line{to{stroke-dashoffset:0}}.forecast-bar{transform-origin:bottom;animation:forecast-grow .8s ease-out both}.forecast-path{stroke-dasharray:1;stroke-dashoffset:1;animation:forecast-line 1.2s ease-out forwards}@media(prefers-reduced-motion:reduce){.forecast-bar,.forecast-path{animation:none;transform:none;stroke-dashoffset:0}}`}</style>
    <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div><div className="mb-1 text-xs text-white/55"><Link href={`/${encodeURIComponent(orgSlug)}/finance/dashboard`} className="hover:text-emerald-300">Finance Dashboard</Link><span className="mx-2">/</span><Link href={`/${encodeURIComponent(orgSlug)}/finance/cash-flow`} className="hover:text-emerald-300">Cash Flow</Link><span className="mx-2">/</span><span className="text-white/85">Forecast</span></div><h1 className="text-[25px] font-bold tracking-tight">Forecast</h1><p className="text-sm text-white/60">Projection based on average cash movements over the last 90 days.</p></div>
      <div className="flex gap-2"><select value={months} onChange={(event) => setMonths(Number(event.target.value))} aria-label="Forecast period" className="h-9 rounded-lg border border-white/[.14] bg-[#191c1e] px-3 text-sm"><option value="1">Next 1 Month</option><option value="3">Next 3 Months</option><option value="6">Next 6 Months</option></select><button data-workspace-button="primary" onClick={refreshWorkspace} className="inline-flex h-9 items-center gap-2 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-4 text-sm font-semibold hover:brightness-110">↻ Recalculate</button></div>
    </header>

    <section className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {[{ title: "Projected Closing Balance", value: money(closing), detail: `By ${rows.at(-1)?.period ?? "Mar 2027"}`, badge: "Forecast", color: "emerald", icon: "▥" }, { title: "Projected Cash Inflow", value: money(totalIn), detail: `Next ${months} month${months === 1 ? "" : "s"}`, badge: "Forecast", color: "emerald", icon: "↓" }, { title: "Projected Cash Outflow", value: money(totalOut), detail: `Next ${months} month${months === 1 ? "" : "s"}`, badge: "Forecast", color: "rose", icon: "↑" }, { title: "Net Cash Movement", value: money(totalNet), detail: "Inflow − Outflow", badge: "Net", color: "blue", icon: "▮" }].map((item) => <article key={item.title} className={`${panel} relative min-h-[104px] p-3`}><div className="flex justify-between gap-2"><p className="text-sm text-white/75">{item.title}</p><span className={`rounded-full px-2 py-0.5 text-[11px] ${cardTones[item.color]}`}>{item.badge}</span></div><p className="mt-1 text-[25px] font-bold leading-7">{item.value}</p><p className="mt-1 text-xs text-white/60">{item.detail}</p><span className={`absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-lg text-xl ${cardTones[item.color]}`}>{item.icon}</span></article>)}
    </section>

    <section className="grid gap-3 xl:grid-cols-[1.55fr_.95fr]">
      <article className={`${panel} p-3 sm:p-4`}><h2 className="text-lg font-semibold">Cash Flow Forecast (Next {months} Month{months === 1 ? "" : "s"})</h2><div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-white/65"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-emerald-400"/>Projected Inflow</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-violet-400"/>Projected Outflow</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full border-2 border-white"/>Projected Closing Balance</span></div><div className="mt-2 h-[220px] sm:h-[245px]"><svg viewBox="0 0 720 245" preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={`Cash flow projection over ${months} months`}><defs><linearGradient id="forecastIn" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#23d39b" stopOpacity=".72"/><stop offset="1" stopColor="#23d39b" stopOpacity=".05"/></linearGradient><linearGradient id="forecastOut" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a56bef" stopOpacity=".74"/><stop offset="1" stopColor="#a56bef" stopOpacity=".05"/></linearGradient></defs>{[45,90,135,180,220].map((y,index)=><g key={y}><path d={`M52 ${y}H710`} stroke="white" strokeOpacity=".12"/><text x="2" y={y+4} fill="white" fillOpacity=".62" fontSize="12">₹{25-index*5}L</text></g>)}<path className="forecast-bar" d={`M52 220 L52 ${210-totalIn/80000} Q200 ${150-totalIn/110000} 300 ${175-totalIn/110000} T520 ${130-totalIn/120000} T710 ${110-totalIn/110000} L710 220Z`} fill="url(#forecastIn)"/><path className="forecast-bar" d={`M52 220 L52 ${215-totalOut/65000} Q200 ${195-totalOut/85000} 300 ${195-totalOut/85000} T520 ${180-totalOut/90000} T710 ${170-totalOut/85000} L710 220Z`} fill="url(#forecastOut)"/><path className="forecast-path" pathLength="1" d={rows.map((row,index)=>`${index===0?"M":"L"} ${100+index*500/Math.max(1,rows.length-1)} ${190-index*28}`).join(" ")} fill="none" stroke="white" strokeWidth="2" strokeDasharray="7 7"/>{rows.map((row,index)=><g key={row.period}><circle cx={100+index*500/Math.max(1,rows.length-1)} cy={190-index*28} r="5" fill="#fff" stroke="#111" strokeWidth="2"/><text x={100+index*500/Math.max(1,rows.length-1)} y="239" textAnchor="middle" fill="white" fillOpacity=".72" fontSize="12">{row.period}</text></g>)}<rect x="661" y="69" width="56" height="25" rx="6" fill="#36393d" stroke="white" strokeOpacity=".5"/><text x="689" y="86" textAnchor="middle" fill="white" fontSize="12">{(closing/100000).toFixed(1)}L</text></svg></div></article>
      <article className={`${panel} p-3 sm:p-4`}><h2 className="text-lg font-semibold">Forecast Summary</h2><p className="mb-2 text-xs text-white/55">Key projections for the selected period.</p>{[{ key:"Forecast Period", value:`Jan 1, 2027 – ${months === 1 ? "Jan 31" : "Mar 31"}, 2027` },{key:"Total Projected Inflow",value:money(totalIn),tone:"text-emerald-300"},{key:"Total Projected Outflow",value:money(totalOut),tone:"text-rose-300"},{key:"Net Cash Movement",value:money(totalNet),tone:"text-emerald-300"},{key:"Opening Balance",value:"₹13,30,000"},{key:"Projected Closing Balance",value:money(closing),tone:"text-emerald-300"}].map((row,index)=><div key={row.key} className="flex min-h-[35px] items-center justify-between gap-3 border-b border-white/[.1] py-2 text-xs"><span className="text-white/65">{["▦","↓","↑","☰","▥","▥"][index]}　{row.key}</span><span className={`text-right font-medium ${row.tone??""}`}>{row.value}</span></div>)}</article>
    </section>

    <section className="grid gap-3 xl:grid-cols-2">
      <article className={`${panel} overflow-x-auto p-3 sm:p-4`}><h2 className="text-lg font-semibold">Monthly Forecast Breakdown</h2><table className="mt-2 w-full min-w-[540px] text-left text-xs"><thead className="text-white/55"><tr className="border-b border-white/10"><th className="py-2 font-medium">Period</th><th className="py-2 text-right font-medium">Projected Inflow</th><th className="py-2 text-right font-medium">Projected Outflow</th><th className="py-2 text-right font-medium">Net Movement</th><th className="py-2 text-right font-medium">Closing Balance</th></tr></thead><tbody>{rows.map((row)=><tr key={row.period} className="border-b border-white/[.08]"><td className="py-2.5">{row.period}</td><td className="py-2.5 text-right text-emerald-300">{money(row.inflow)}</td><td className="py-2.5 text-right text-rose-300">{money(row.outflow)}</td><td className="py-2.5 text-right text-emerald-300">{money(row.net)}</td><td className="py-2.5 text-right">{money(row.closing)}</td></tr>)}</tbody></table></article>
      <article className={`${panel} p-3 sm:p-4`}><h2 className="text-lg font-semibold">Cash Flow Drivers (Forecast)</h2><div className="mt-3 grid gap-5 sm:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">Top Inflow Sources</h3>{cashTop.map((item)=><div key={item.name} className="flex items-center justify-between border-b border-white/[.08] py-2 text-xs"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-emerald-400"/>{item.name}</span><b className="text-emerald-300">{money(item.value)}</b></div>)}</div><div><h3 className="mb-2 text-sm font-semibold">Top Outflow Categories</h3>{outTop.map((item)=><div key={item.name} className="flex items-center justify-between border-b border-white/[.08] py-2 text-xs"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-rose-400"/>{item.name}</span><b className="text-rose-300">{money(item.value)}</b></div>)}</div></div></article>
    </section>

    <section className="grid gap-3 xl:grid-cols-[1.45fr_.95fr]"><article className={`${panel} p-3 sm:p-4`}><h2 className="text-lg font-semibold">Liquidity Forecast</h2><p className="text-xs text-white/55">Expected available cash and liquidity position.</p><div className="mt-3 flex h-[190px] items-end justify-around gap-6 border-b border-white/15 px-2">{rows.map((row,index)=><div key={row.period} className="flex h-full flex-1 items-end justify-center gap-1.5"><div className="forecast-bar relative w-[28%] rounded-t-md bg-gradient-to-t from-emerald-700 to-emerald-400" style={{height:`${Math.max(25,row.closing/maxBalance*80)}%`,animationDelay:`${index*120}ms`}} title={`Available cash ${money(row.closing)}`}><span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px]">₹{(row.closing/100000).toFixed(1)}L</span></div><div className="forecast-bar relative w-[28%] rounded-t-md bg-gradient-to-t from-violet-800 to-violet-400" style={{height:`${Math.max(20,row.outflow/maxBalance*80)}%`,animationDelay:`${index*120+80}ms`}} title={`Minimum required ${money(row.outflow)}`}><span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px]">₹{(row.outflow/100000).toFixed(1)}L</span></div><span className="absolute translate-y-7 text-[11px] text-white/65">{row.period}</span></div>)}</div><div className="mt-8 flex justify-center gap-5 text-xs text-white/65"><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-emerald-400"/>Available Cash</span><span><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-violet-400"/>Minimum Required</span></div></article>
      <article className={`${panel} p-3 sm:p-4`}><h2 className="text-lg font-semibold">✦ Forecast Insights</h2><ul className="mt-3 space-y-3 text-sm text-white/85"><li className="flex gap-3"><span className="text-emerald-300">↗</span>Cash balance is expected to grow by {((totalNet/1330000)*100).toFixed(1)}% ({money(totalNet)}) in the next {months} month{months===1?"":"s"}.</li><li className="flex gap-3"><span className="text-emerald-300">▦</span>Highest net inflow expected in {rows.reduce((best,row)=>row.net>best.net?row:best,rows[0]).period} ({money(Math.max(...rows.map(row=>row.net)))}).</li><li className="flex gap-3"><span className="text-emerald-300">⬡</span>Liquidity remains healthy throughout the forecast period.</li><li className="flex gap-3"><span className="text-amber-300">⚠</span>Monitor office and operations expenses as cash outflows change.</li></ul><button data-workspace-button="secondary" onClick={refreshWorkspace} className="mt-5 h-9 w-full rounded-lg border border-white/[.15] bg-white/[.04] text-sm hover:bg-white/[.08]">Recalculate forecast</button></article></section>
  </main>;
}
