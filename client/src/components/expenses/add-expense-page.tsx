"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { initialExpenses, readExpenses, saveExpenses, type StoredExpense } from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";

type Workspace = "admin" | "owner" | "finance";
type ExpenseKind = "One-Time" | "Recurring" | "Reimbursable";
type ExpenseForm = { description: string; vendor: string; category: string; amount: string; date: string; method: string; submittedBy: string; billNumber: string; notes: string; kind: ExpenseKind; gstInputCredit: boolean; receiptName: string; receiptDataUrl: string };
const methods = ["Corporate Card", "NEFT", "Bank Transfer", "UPI", "Cash", "Other"];
const categories = ["Cloud & Hosting", "Software", "Payroll", "Operations", "Marketing", "Travel", "Other"];
const currency = (amount: number) => `₹${Math.round(amount).toLocaleString("en-IN")}`;
const field = "mt-1.5 h-[38px] w-full rounded-lg border border-white/[.13] bg-[#17191a] px-3 text-[14px] text-white outline-none transition placeholder:text-white/35 focus:border-[#35c99a] focus:ring-1 focus:ring-[#35c99a]/25";
const label = "block text-[13px] font-medium text-white/85";

function Switch({ checked, onChange, labelText }: { checked: boolean; onChange: (value: boolean) => void; labelText: string }) {
  return <button type="button" role="switch" aria-label={labelText} aria-checked={checked} onClick={() => onChange(!checked)} className={`relative h-[22px] w-[40px] shrink-0 rounded-full transition ${checked ? "bg-[#20b987]" : "bg-white/20"}`}><span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[21px]" : "left-[3px]"}`} /></button>;
}

function ArrowBack() { return <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none"><path d="M16 10H4m0 0 5-5m-5 5 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>; }
function UploadIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5h14v-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>; }

export default function AddExpensePage({ workspace = "owner" }: { workspace?: Workspace }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}/${workspace}`;
  const draftKey = `founder-os-expense-draft-${workspace}-${orgSlug}`;
  const submitLabel = workspace === "owner" ? "Save Expense" : "Submit for Approval";
  const [kind, setKind] = useState<ExpenseKind>("One-Time");
  const [description, setDescription] = useState("");
  const [vendor, setVendor] = useState("");
  const [category, setCategory] = useState("Cloud & Hosting");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("Corporate Card");
  const [submittedBy, setSubmittedBy] = useState(workspace === "admin" ? "Organization Admin" : workspace === "finance" ? "Finance Manager" : "Workspace Owner");
  const [billNumber, setBillNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [gstInputCredit, setGstInputCredit] = useState(true);
  const [receiptName, setReceiptName] = useState("");
  const [receiptDataUrl, setReceiptDataUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(draftKey);
        if (!saved) return;
        const draft = JSON.parse(saved) as Partial<ExpenseForm>;
        if (draft.description) setDescription(draft.description);
        if (draft.vendor) setVendor(draft.vendor);
        if (draft.category) setCategory(draft.category);
        if (draft.amount) setAmount(draft.amount);
        if (draft.date) setDate(draft.date);
        if (draft.method) setMethod(draft.method);
        if (draft.submittedBy) setSubmittedBy(draft.submittedBy);
        if (draft.billNumber) setBillNumber(draft.billNumber);
        if (draft.notes) setNotes(draft.notes);
        if (draft.kind) setKind(draft.kind);
        if (typeof draft.gstInputCredit === "boolean") setGstInputCredit(draft.gstInputCredit);
        if (draft.receiptName) setReceiptName(draft.receiptName);
        if (draft.receiptDataUrl) setReceiptDataUrl(draft.receiptDataUrl);
        setNotice("Saved draft restored.");
      } catch {
        window.localStorage.removeItem(draftKey);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey]);

  const enteredAmount = Number(amount) || 0;
  const baseAmount = gstInputCredit ? Math.round(enteredAmount / 1.18) : enteredAmount;
  const gstAmount = gstInputCredit ? enteredAmount - baseAmount : 0;
  const draft: ExpenseForm = { description, vendor, category, amount, date, method, submittedBy, billNumber, notes, kind, gstInputCredit, receiptName, receiptDataUrl };
  function saveDraft() {
    window.localStorage.setItem(draftKey, JSON.stringify(draft));
    setNotice("Expense draft saved on this device.");
    setError("");
  }

  function handleReceipt(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { setError("Receipt file must be 10 MB or smaller."); return; }
    if (!/[.](pdf|png|jpe?g)$/i.test(file.name)) { setError("Choose a PDF, JPG, or PNG receipt."); return; }
    const reader = new FileReader();
    reader.onload = () => { setReceiptDataUrl(typeof reader.result === "string" ? reader.result : ""); setReceiptName(file.name); setError(""); };
    reader.onerror = () => setError("This receipt could not be read. Try another file.");
    reader.readAsDataURL(file);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(amount);
    if (!description.trim() || !vendor.trim() || !date || !Number.isFinite(parsed) || parsed <= 0 || !submittedBy.trim()) {
      setError("Complete the expense title, vendor, amount, date, and submitter.");
      return;
    }
    setSaving(true);
    const expenses = readExpenses(initialExpenses);
    const nextId = `EXP-${Math.max(2084, ...expenses.map((expense) => Number(expense.id.replace("EXP-", "")) || 0)) + 1}`;
    const entry: StoredExpense = {
      id: nextId,
      description: description.trim(),
      vendor: vendor.trim(),
      category,
      method,
      date,
      amount: Math.round(parsed),
      status: "Pending",
      recurring: kind === "Recurring",
      reimbursable: kind === "Reimbursable",
      submittedBy: submittedBy.trim(),
      billNumber: billNumber.trim(),
      notes: notes.trim(),
      gstRate: 18,
      gstInputCredit,
      receiptName: receiptName || undefined,
      receiptDataUrl: receiptDataUrl || undefined,
      lineItems: [{ description: description.trim(), hsn: "", baseAmount, gstRate: gstInputCredit ? 18 : 0 }],
      approvalTrail: [{ event: workspace === "owner" ? "Expense saved" : "Expense submitted for approval", by: submittedBy.trim(), at: new Date().toISOString() }],
    };
    if (!(await saveExpenses([entry, ...expenses]))) return;
    window.localStorage.removeItem(draftKey);
    router.push(`${base}/expenses`);
  }

  const body = (
    <>
      {notice && <div role="status" className="mb-3 flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss">×</button></div>}
      {error && <p role="alert" className="mb-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{error}</p>}
      <form id="add-expense-form" onSubmit={submit} className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.75fr)_minmax(320px,.85fr)]">
        <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 shadow-[0_10px_28px_rgba(0,0,0,.16)] sm:p-[18px]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-[18px] font-semibold">Expense Information</h2><div className="flex rounded-lg border border-white/[.12] bg-black/15 p-0.5">{(["One-Time", "Recurring", "Reimbursable"] as const).map((option) => <button type="button" key={option} onClick={() => setKind(option)} className={`rounded-md px-2.5 py-1 text-[12px] transition ${kind === option ? "bg-[#176f58] text-[#aaf1d5]" : "text-white/60 hover:text-white"}`}>{option}</button>)}</div></div>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <label className={`${label} sm:col-span-2`}>Expense Title<input required value={description} onChange={(event) => setDescription(event.target.value)} className={field} placeholder="e.g. AWS Production Server Hosting"/></label>
            <label className={`${label} sm:col-span-2`}>Vendor / Merchant<input required value={vendor} onChange={(event) => setVendor(event.target.value)} className={field} placeholder="Vendor or merchant name"/></label>
            <label className={label}>Category<select value={category} onChange={(event) => setCategory(event.target.value)} className={field}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className={label}>Amount in INR<div className="relative"><span className="absolute left-3 top-[10px] text-white/60">₹</span><input required type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} className={`${field} pl-7`} placeholder="0"/></div></label>
            <label className={label}>Expense Date<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} className={field}/></label>
            <label className={label}>Payment Method<select value={method} onChange={(event) => setMethod(event.target.value)} className={field}>{methods.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label className={label}>Submitted By<input required value={submittedBy} onChange={(event) => setSubmittedBy(event.target.value)} className={field} placeholder="Your name"/></label>
            <label className={label}>Invoice / Bill Reference<input value={billNumber} onChange={(event) => setBillNumber(event.target.value)} className={field} placeholder="Invoice or receipt number"/></label>
          </div>
          <div className="my-4 flex flex-wrap items-center justify-between gap-3 border-y border-white/[.08] py-3"><label className="flex items-center gap-2.5 text-[13px] text-white/85"><Switch checked={gstInputCredit} onChange={setGstInputCredit} labelText="GST input tax credit"/>GST Input Tax Credit 18%</label><span className="text-[13px] text-white/60">GST Amount <b className="ml-2 text-white">{currency(gstAmount)}</b></span></div>
          <label className={label}>Notes / Business Justification<textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1.5 min-h-[78px] w-full resize-y rounded-lg border border-white/[.13] bg-[#17191a] px-3 py-2 text-[14px] text-white outline-none placeholder:text-white/35 focus:border-[#35c99a]" placeholder="Why is this expense needed?"/></label>
        </section>
        <div className="grid gap-3">
          <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 sm:p-[18px]"><h2 className="mb-3 text-[18px] font-semibold">Receipt &amp; Supporting Document</h2><div className="flex min-h-[166px] flex-col items-center justify-center rounded-lg border border-dashed border-white/25 bg-white/[.025] p-4 text-center"><UploadIcon/><p className="mt-2 text-[14px]">Drag &amp; drop receipt or GST invoice here</p><p className="mt-0.5 text-[12px] text-white/50">PDF, JPG, PNG up to 10MB</p><label data-workspace-button="secondary" className="mt-3 cursor-pointer rounded-lg border border-white/[.15] bg-white/[.04] px-3 py-1.5 text-[13px] hover:bg-white/[.09]">Browse Files<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="sr-only" onChange={(event) => handleReceipt(event.target.files?.[0])}/></label>{receiptName&&<div className="mt-3 flex items-center gap-2 text-xs text-emerald-200">{receiptName}<button type="button" onClick={()=>{setReceiptName("");setReceiptDataUrl("");}} className="text-rose-300 underline">Remove</button></div>}</div></section>
          <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 sm:p-[18px]"><h2 className="mb-4 text-[18px] font-semibold">Submission Summary &amp; Approval Flow</h2><dl className="space-y-2.5 text-[13px]"><div className="flex justify-between gap-3"><dt className="text-white/60">Expense Title</dt><dd className="max-w-[65%] truncate text-right">{description||"Expense title"}</dd></div><div className="flex justify-between gap-3"><dt className="text-white/60">Base Amount</dt><dd>{currency(baseAmount)}</dd></div><div className="flex justify-between gap-3"><dt className="text-white/60">GST (18% ITC)</dt><dd>{currency(gstAmount)}</dd></div><div className="flex justify-between gap-3 border-t border-white/[.1] pt-2 font-semibold"><dt>Total Amount</dt><dd>{currency(enteredAmount)}</dd></div><div className="flex justify-between gap-3 border-t border-white/[.1] pt-2"><dt className="text-white/60">Approval Status</dt><dd><span className="rounded-full border border-amber-400/25 bg-amber-500/15 px-2 py-1 text-[11px] text-amber-200">Will be submitted as Pending</span></dd></div><div className="flex justify-between gap-3"><dt className="text-white/60">Approver</dt><dd>Finance Manager / Founder</dd></div></dl><div className="mt-5 flex justify-end gap-2"><Link data-workspace-button="secondary" href={`${base}/expenses`} className="inline-flex h-9 items-center rounded-lg border border-white/[.15] px-3 text-[13px] hover:bg-white/[.06]">Cancel</Link><button data-workspace-button="primary" type="submit" form="add-expense-form" disabled={saving} className="h-9 rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 text-[13px] font-medium hover:brightness-110 disabled:opacity-60">{saving?"Saving…":submitLabel}</button></div></section>
        </div>
      </form>
    </>
  );

  const topActions = <><button data-workspace-button="secondary" type="button" onClick={saveDraft} className="h-9 rounded-lg border border-white/[.15] bg-white/[.045] px-3 text-[13px] hover:bg-white/[.1]">Save as Draft</button><button data-workspace-button="primary" type="submit" form="add-expense-form" disabled={saving} className="h-9 rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 text-[13px] font-medium hover:brightness-110 disabled:opacity-60">{saving?"Saving…":submitLabel}</button></>;
  if (workspace === "owner") return <OwnerWorkspacePage activePage="Expenses" title="Add Expense" description="Create a new company expense record and submit it for financial approval." breadcrumbExtra="Add Expense" actions={topActions} contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[28px] lg:py-[10px]">{body}</OwnerWorkspacePage>;

  return <div className="w-full min-w-0 px-3 pb-6 pt-2.5 sm:px-3.5"><div className="mb-4 flex items-center gap-2 text-[12px] text-white/55"><Link href={workspace === "finance" ? `${base}/dashboard` : `/${encodeURIComponent(orgSlug)}/admin/dashboard`} className="hover:text-white">{workspace === "finance" ? "Finance Dashboard" : "Dashboard"}</Link><span>/</span><Link href={`${base}/expenses`} className="hover:text-white">Expenses</Link><span>/</span><span className="text-white">Add Expense</span></div><div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><Link data-workspace-button="secondary" href={`${base}/expenses`} className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/[.15] bg-white/[.04] px-3 text-sm hover:bg-white/[.09]"><ArrowBack/>Back to Expenses</Link><div><h1 className="text-[24px] font-bold">Add Expense</h1><p className="text-[14px] text-white/65">Create a new company expense record and submit it for financial approval.</p></div></div><div className="flex gap-2">{topActions}</div></div>{body}</div>;
}
