"use client";

import { readWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";

type CategoryType = "Expense" | "Income" | "Tax";
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#191c1d,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.16)]";
const baseInput = "mt-1 h-10 w-full rounded-lg border border-white/[.15] bg-[#202325] px-3 text-sm text-white outline-none placeholder:text-white/45 focus:border-emerald-400/70";
const storageKey = "founder-os-finance-category-state";

function Icon({ path, className = "h-6 w-6" }: { path: string; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={path}/></svg>;
}

export default function FinanceAddCategoryPage() {
  const router = useRouter();
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const [type, setType] = useState<CategoryType>("Expense");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [parent, setParent] = useState("");
  const [description, setDescription] = useState("");
  const [budgetEnabled, setBudgetEnabled] = useState(true);
  const [monthlyBudget, setMonthlyBudget] = useState("1000000");
  const [threshold, setThreshold] = useState("80");
  const [autoCategorize, setAutoCategorize] = useState(false);
  const [error, setError] = useState("");
  const typeIcon = type === "Expense" ? "M5 7h14v12H5zM5 7l3-3h8l3 3M15 12h4" : type === "Income" ? "M4 19h16M5 16l5-5 4 3 6-8M16 6h4v4" : "M4 4h16v16H4zM8 9h8m-8 4h8m-8 4h5";
  const tone = type === "Expense" ? { bg: "bg-rose-500/20", text: "text-rose-300", badge: "border-rose-300/25 bg-rose-500/20 text-rose-300" } : type === "Income" ? { bg: "bg-emerald-500/20", text: "text-emerald-300", badge: "border-emerald-300/25 bg-emerald-500/20 text-emerald-300" } : { bg: "bg-blue-500/20", text: "text-blue-300", badge: "border-blue-300/25 bg-blue-500/20 text-blue-300" };
  const title = name.trim() || "Category Name";
  const previewBudget = useMemo(() => Number(monthlyBudget || 0).toLocaleString("en-IN"), [monthlyBudget]);

  async function saveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = name.trim();
    if (!cleanedName) { setError("Enter a category name to continue."); return; }
    const category = { id: Date.now(), name: cleanedName, type, budget: budgetEnabled ? Number(monthlyBudget || 0) : 0, spend: 0, active: true, color: type === "Expense" ? "#df765e" : type === "Income" ? "#2fc89a" : "#4d9be8", icon: typeIcon, code, parent, description, autoCategorize, budgetEnabled, threshold: Number(threshold) };
    try {
      const saved = readWorkspaceStorage(storageKey);
      const data = saved ? JSON.parse(saved) as { categories?: unknown[]; rules?: unknown[] } : {};
      if (!(await saveWorkspaceStorage(storageKey, JSON.stringify({ ...data, categories: [...(data.categories ?? []), category] })))) return;
      router.push(`/${encodeURIComponent(orgSlug)}/finance/categories`);
    } catch {
      setError("Could not save this category in this browser. Please try again.");
    }
  }

  const types: { name: CategoryType; detail: string; path: string; color: string }[] = [
    { name: "Expense", detail: "Track business spending and costs", path: "M5 7h14v12H5zM5 7l3-3h8l3 3M15 12h4", color: "text-rose-300 bg-rose-500/20" },
    { name: "Income", detail: "Track revenue and earnings", path: "M4 19h16M5 16l5-5 4 3 6-8M16 6h4v4", color: "text-emerald-300 bg-emerald-500/20" },
    { name: "Tax", detail: "Track GST, TDS and other tax entries", path: "M4 4h16v16H4zM8 9h8m-8 4h8m-8 4h5", color: "text-blue-300 bg-blue-500/20" },
  ];

  return <main className="w-full min-w-0 space-y-3 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]">
    <header className="flex items-center gap-3"><Link data-workspace-button="secondary" href={`/${encodeURIComponent(orgSlug)}/finance/categories`} aria-label="Back to Categories" className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-white/[.14] bg-[#1b1e20] text-xl hover:bg-white/[.08]">←</Link><div><h1 className="text-[25px] font-bold tracking-tight">Add Category</h1><p className="text-sm text-white/60">Create a new accounting category to organize your income, expenses, or tax records.</p></div></header>
    {error && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
    <form onSubmit={saveCategory} className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,.9fr)]">
      <div className="space-y-3"><section className={`${panel} p-3 sm:p-4`}><h2 className="text-xl font-bold">Category Details</h2><p className="text-sm text-white/60">Enter the basic information for the category.</p>
        <fieldset className="mt-4"><legend className="mb-2 text-sm font-semibold">Category Type <span className="text-rose-400">*</span></legend><div className="grid gap-2 sm:grid-cols-3">{types.map((item) => <button key={item.name} type="button" aria-pressed={type === item.name} onClick={() => setType(item.name)} className={`relative min-h-[126px] rounded-xl border p-3 text-left transition ${type === item.name ? "border-emerald-400 bg-emerald-500/[.07] ring-1 ring-emerald-400/40" : "border-white/[.14] bg-white/[.015] hover:border-white/30"}`}><span className={`grid h-10 w-10 place-items-center rounded-lg ${item.color}`}><Icon path={item.path}/></span>{type === item.name && <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-emerald-400 text-sm font-bold text-[#06271e]">✓</span>}<strong className="mt-2 block text-[17px]">{item.name}</strong><span className="mt-0.5 block text-xs leading-4 text-white/65">{item.detail}</span></button>)}</div></fieldset>
        <label className="mt-4 block text-sm font-semibold">Category Name <span className="text-rose-400">*</span><input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Marketing, Salaries, Office Supplies" className={baseInput}/></label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Category Code <span className="font-normal text-white/55">(Optional)</span><input maxLength={24} value={code} onChange={(event) => setCode(event.target.value)} placeholder="e.g. EXP-MKT" className={baseInput}/></label><label className="text-sm font-semibold">Parent Category <span className="font-normal text-white/55">(Optional)</span><select value={parent} onChange={(event) => setParent(event.target.value)} className={baseInput}><option value="">Select Parent Category</option><option>Operations</option><option>Office Supplies</option><option>Cloud & Software</option></select></label></div>
        <label className="mt-3 block text-sm font-semibold">Description <span className="font-normal text-white/55">(Optional)</span><textarea maxLength={250} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe what records belong in this category..." className="mt-1 min-h-[78px] w-full resize-y rounded-lg border border-white/[.15] bg-[#202325] px-3 py-2 text-sm outline-none placeholder:text-white/45 focus:border-emerald-400/70"/><span className="block text-right text-[11px] text-white/50">{description.length} / 250</span></label>
      </section>
      <section className={`${panel} p-3 sm:p-4`}><h2 className="text-xl font-bold">Budget &amp; Rules</h2><p className="text-sm text-white/60">Set an optional budget and categorization rules.</p><div className="mt-4 flex items-start gap-3"><button type="button" role="switch" aria-checked={budgetEnabled} aria-label="Set monthly budget" onClick={() => setBudgetEnabled((enabled) => !enabled)} className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full ${budgetEnabled ? "bg-emerald-500" : "bg-white/20"}`}><span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${budgetEnabled ? "translate-x-5" : ""}`}/></button><div><strong className="text-sm">Set Monthly Budget</strong><p className="text-xs text-white/55">Track and monitor spending against a monthly limit.</p></div></div>{budgetEnabled && <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Monthly Budget (₹)<input type="number" min="0" step="1" value={monthlyBudget} onChange={(event) => setMonthlyBudget(event.target.value)} className={baseInput}/></label><label className="text-sm">Alert Threshold<select value={threshold} onChange={(event) => setThreshold(event.target.value)} className={baseInput}><option value="80">80% of Budget</option><option value="90">90% of Budget</option><option value="100">100% of Budget</option></select></label></div>}<div className="mt-4 flex items-start gap-3"><button type="button" role="switch" aria-checked={autoCategorize} aria-label="Enable auto categorization" onClick={() => setAutoCategorize((enabled) => !enabled)} className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full ${autoCategorize ? "bg-emerald-500" : "bg-white/20"}`}><span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${autoCategorize ? "translate-x-5" : ""}`}/></button><div><strong className="text-sm">Enable Auto-Categorization</strong><p className="text-xs text-white/55">Automatically assign matching transactions to this category.</p></div></div>{autoCategorize && <label className="mt-3 block text-sm">Matching keywords<input value={code} onChange={(event) => setCode(event.target.value)} placeholder="AWS, Google Ads, vendor name" className={baseInput}/></label>}</section></div>
      <aside className="space-y-3"><section className={`${panel} p-3 sm:p-4`}><h2 className="text-xl font-bold">Category Preview</h2><p className="text-sm text-white/60">How this category will appear in your accounts.</p><div className="mt-4 flex items-center gap-3 rounded-xl border border-white/[.13] bg-white/[.025] p-3"><span className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl ${tone.bg} ${tone.text}`}><Icon path={typeIcon} className="h-7 w-7"/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="truncate text-lg">{title}</strong><span className={`rounded-lg border px-2 py-1 text-xs ${tone.badge}`}>{type}</span></div><p className="mt-1 text-sm text-white/75">{budgetEnabled && monthlyBudget ? `₹${previewBudget} (Monthly Budget)` : "No monthly budget set"}</p></div></div></section>
        <section className={`${panel} p-3 sm:p-4`}><h2 className="text-xl font-bold">Category Guidelines</h2><p className="text-sm text-white/60">Best practices for creating categories.</p><ul className="mt-4 space-y-3 text-sm"><li className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300"><Icon path="m5 12 4 4L19 6"/></span><span>Use clear and specific names (e.g. Marketing, Travel, Software).</span></li><li className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-500/15 text-blue-300"><Icon path="M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></span><span>Keep a structured hierarchy using parent categories.</span></li><li className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-300"><Icon path="M4 19h16M5 16l5-5 4 3 6-8M16 6h4v4"/></span><span>Set a monthly budget for better spend control.</span></li><li className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-violet-500/15 text-violet-300"><Icon path="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/></span><span>Enable auto-categorization for recurring transactions.</span></li><li className="flex gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-rose-500/15 text-rose-300"><Icon path="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a.6.6 0 0 1 0 .8ZM7.5 7.5h.01"/></span><span>Use Tax category for GST, TDS, and other tax-related entries.</span></li></ul></section></aside>
      <div className="flex justify-end gap-2 xl:col-span-2"><Link data-workspace-button="secondary" href={`/${encodeURIComponent(orgSlug)}/finance/categories`} className="inline-flex h-11 items-center rounded-lg border border-white/[.15] px-5 text-sm hover:bg-white/[.06]">Cancel</Link><button data-workspace-button="primary" className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-[#12cf91] to-[#12bd83] px-5 text-sm font-semibold text-white hover:brightness-110"><Icon path="M12 5v14M5 12h14" className="h-4 w-4"/>Add Category</button></div>
    </form>
  </main>;
}
