"use client";

import { readWorkspaceStorage, removeWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { reportingDate } from "@/lib/reporting-dates";

type Entry = { id: string; date: string; description: string; reference: string; amount: number; status: "Unmatched" | "Suggested"; accountId: string };
type Account = { id: string; name: string; lastFour?: string; kind?: string; status?: string };
type ImportRecord = { id: string; date: string; accountId: string; accountName: string; period: string; fileName: string; entries: number; status: "Completed" | "Failed" };
type ParsedRow = { date: string; description: string; reference: string; amount: number };
type ColumnMap = { date: number; description: number; reference: number; amount: number };
const recKey = "founder-os-finance-reconciliation";
const accountsKey = "founder-os-finance-cash-accounts";
const importsKey = "founder-os-finance-statement-imports";
const baseAccounts: Account[] = [];
const baseImports: ImportRecord[] = [];
const panel = "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1b,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.15)]";
const field = "mt-1.5 h-[38px] w-full rounded-lg border border-white/[.14] bg-[#202326] px-3 text-[13px] text-white outline-none focus:border-[#31c99b]";

function parseCsvLine(line: string) {
  const result: string[] = [];
  let value = ""; let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"' && quoted) { value += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { result.push(value.trim()); value = ""; }
    else value += char;
  }
  result.push(value.trim());
  return result;
}

function parseStatement(text: string, fileName: string): { headers: string[]; rows: string[][] } {
  if (/\.ofx$/i.test(fileName) || text.includes("<STMTTRN>")) {
    const rows = [...text.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map(([, block]) => {
      const get = (tag: string) => block.match(new RegExp(`<${tag}>([^\\r\\n<]+)`, "i"))?.[1]?.trim() || "";
      const rawDate = get("DTPOSTED").slice(0, 8);
      const date = rawDate.length === 8 ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}` : "";
      return [date, get("NAME") || get("MEMO"), get("FITID") || get("REFNUM"), get("TRNAMT")];
    });
    return { headers: ["date", "description", "reference", "amount"], rows };
  }
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  return { headers: lines[0] ? parseCsvLine(lines[0]) : [], rows: lines.slice(1).map(parseCsvLine) };
}

function amountValue(value: string) {
  const cleaned = value.replace(/[₹$€£,\s]/g, "").replace(/[()]/g, (char) => char === "(" ? "-" : "");
  return Number(cleaned);
}

function dateValue(value: string) {
  const trimmed = value.trim();
  if (/^\d{8}$/.test(trimmed)) return `${trimmed.slice(0, 4)}-${trimmed.slice(4, 6)}-${trimmed.slice(6, 8)}`;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? trimmed : parsed.toISOString().slice(0, 10);
}

function Icon({ name, className = "h-5 w-5" }: { name: "upload" | "file" | "match" | "columns" | "shield" | "close" | "eye" | "dots" | "back"; className?: string }) {
  const paths = {
    upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v4h16v-4"/></>,
    file: <><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></>,
    match: <><path d="m13 2-3 8h7l-6 12 2-9H6z"/></>,
    columns: <><path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4M10 16v4"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    eye: <><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.4"/></>,
    dots: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    back: <><path d="M19 12H5m0 0 6-6m-6 6 6 6"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>;
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)} className={`relative h-7 w-[50px] shrink-0 rounded-full transition ${checked ? "bg-[#25c695]" : "bg-white/20"}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[26px]" : "left-1"}`} /></button>;
}

export default function FinanceImportStatementPage({ fromSettings = false }: { fromSettings?: boolean }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}`;
  const backLabel = fromSettings ? "Settings" : "Reconciliation";
  const backUrl = base + (fromSettings ? "/owner/settings" : "/finance/reconciliation");
  const addBankUrl = base + (fromSettings ? "/owner/settings/bank-account" : "/finance/accounts/add");
  const fileInput = useRef<HTMLInputElement>(null);
  const [accounts, setAccounts] = useState<Account[]>(baseAccounts);
  const [accountId, setAccountId] = useState("");
  const [startDate, setStartDate] = useState(() => reportingDate().slice(0, 8) + "01");
  const [endDate, setEndDate] = useState(reportingDate);
  const [autoMatch, setAutoMatch] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(false);
  const [step, setStep] = useState(1);
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [columnMap, setColumnMap] = useState<ColumnMap>({ date: 0, description: 1, reference: 2, amount: 3 });
  const [imports, setImports] = useState<ImportRecord[]>(baseImports);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [recentView, setRecentView] = useState<ImportRecord | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const rawAccounts = readWorkspaceStorage(accountsKey);
        if (rawAccounts) {
          const parsed = JSON.parse(rawAccounts) as { accounts?: Account[] };
          const banks = parsed.accounts?.filter((account) => account.kind === "Bank" && account.status !== "Locked");
          if (banks?.length) { setAccounts(banks); setAccountId(banks[0].id); }
        }
        const savedImports = readWorkspaceStorage(importsKey);
        if (savedImports) setImports(JSON.parse(savedImports) as ImportRecord[]);
      } catch {
        removeWorkspaceStorage(importsKey);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const account = accounts.find((item) => item.id === accountId) || accounts[0];
  const previewRows = useMemo<ParsedRow[]>(() => rawRows.map((row) => ({
    date: dateValue(row[columnMap.date] || ""),
    description: row[columnMap.description] || "",
    reference: row[columnMap.reference] || "",
    amount: amountValue(row[columnMap.amount] || ""),
  })).filter((row) => row.description && Number.isFinite(row.amount) && row.amount !== 0), [rawRows, columnMap]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > 10 * 1024 * 1024) { setError("Statement file must be 10 MB or smaller."); return; }
    if (!/\.(csv|ofx)$/i.test(file.name)) { setError("Choose a CSV or OFX statement. Convert Excel files to CSV before importing."); return; }
    const parsed = parseStatement(await file.text(), file.name);
    if (!parsed.headers.length || !parsed.rows.length) { setError("No statement rows were found in this file."); return; }
    const normalize = (value: string) => value.toLowerCase().replace(/[^a-z]/g, "");
    const findColumn = (...terms: string[]) => parsed.headers.findIndex((header) => terms.some((term) => normalize(header).includes(term)));
    setFileName(file.name);
    setHeaders(parsed.headers);
    setRawRows(parsed.rows);
    setColumnMap({
      date: Math.max(0, findColumn("date", "posted")),
      description: Math.max(0, findColumn("description", "narration", "memo", "name")),
      reference: Math.max(0, findColumn("reference", "ref", "utr", "fitid")),
      amount: Math.max(0, findColumn("amount", "transactionamount", "debitcredit")),
    });
    setStep(2);
  }

  async function importEntries() {
    if (!account) { setError("Add a bank account before importing."); return; }
    if (!previewRows.length) { setError("There are no valid transactions to import."); return; }
    if (!startDate || !endDate || startDate > endDate) { setError("Choose a valid statement period."); return; }
    const existingData = (() => {
      try { return JSON.parse(readWorkspaceStorage(recKey) || "{}") as { entries?: Entry[]; history?: unknown[]; imported?: string[] }; }
      catch { return { entries: [], history: [], imported: [] }; }
    })();
    const seen = new Set((existingData.entries || []).map((item) => item.reference));
    const toImport = skipDuplicates ? previewRows.filter((row) => !seen.has(row.reference)) : previewRows;
    if (!toImport.length) { setError("Every entry in this statement is already imported."); return; }
    const now = new Date();
    const added: Entry[] = toImport.map((row, index) => ({
      id: `statement-${Date.now()}-${index}`,
      date: row.date || startDate,
      description: row.description,
      reference: row.reference || `STMT-${now.getTime().toString().slice(-6)}-${index + 1}`,
      amount: row.amount,
      status: autoMatch ? "Suggested" : "Unmatched",
      accountId: account.id,
    }));
    const importedIds = [...(existingData.imported || []), ...added.map((entry) => entry.id)];
    const saveEntries = saveWorkspaceStorage(recKey, JSON.stringify({ ...existingData, history: existingData.history || [], entries: [...added, ...(existingData.entries || [])], imported: importedIds }));
    const period = `${new Date(`${startDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })} – ${new Date(`${endDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}`;
    const record: ImportRecord = { id: `import-${now.getTime()}`, date: now.toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }), accountId: account.id, accountName: `${account.name} ${account.lastFour ? `•••• ${account.lastFour}` : ""}`.trim(), period, fileName, entries: added.length, status: "Completed" };
    const updatedImports = [record, ...imports];
    const saveImport = saveWorkspaceStorage(importsKey, JSON.stringify(updatedImports));
    if (!(await saveEntries) || !(await saveImport)) return;
    setImports(updatedImports);
    setNotice(`${added.length} bank entries imported. Returning to ${backLabel.toLowerCase()}…`);
    window.setTimeout(() => router.push(backUrl), 900);
  }

  function goNext() {
    setError("");
    if (!account) return;
    if (step === 2 && !previewRows.length) { setError("Map the statement columns to valid transaction values."); return; }
    if (step < 4) setStep((current) => current + 1);
    else void importEntries();
  }

  function removeImport(id: string) {
    const updated = imports.filter((item) => item.id !== id);
    setImports(updated); saveWorkspaceStorage(importsKey, JSON.stringify(updated)); setMenuId(null);
  }

  const steps = ["Upload Statement", "Map Columns", "Preview & Verify", "Import"];
  return <div className="w-full min-w-0 px-3 pb-8 pt-4 sm:px-4 lg:px-[17px]">
    <div className="mb-4 flex items-center gap-4"><Link data-workspace-button="secondary" href={backUrl} aria-label={`Back to ${backLabel}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-[#191c1e] text-white hover:bg-white/[.08]"><Icon name="back" className="h-6 w-6"/></Link><div><div className="mb-1 text-[12px] text-white/55"><Link href={backUrl} className="hover:text-white">{backLabel}</Link><span className="mx-1">/</span><span className="text-white/80">Import Statement</span></div><h1 className="text-[24px] font-bold tracking-tight sm:text-[27px]">Import Statement</h1><p className="mt-0.5 text-[14px] text-white/70">Upload a CSV or OFX bank statement for reconciliation.</p></div></div>
    <p className="mb-3 text-sm text-white/65">For CSV files, use the <Link href={base + (fromSettings ? "/owner/import-data?type=bank" : "/finance/reconciliation/csv")} className="text-emerald-300">validated CSV import</Link>.</p>
    {!account && (
      <section className={`${panel} mb-3 flex flex-wrap items-center justify-between gap-3 p-4`}>
        <p className="text-sm text-white/75">Add an unlocked bank account to continue with your import.</p>
        <Link href={addBankUrl} data-workspace-button="primary" className="rounded-lg px-3 py-2">Add bank account</Link>
      </section>
    )}
    {error && <p role="alert" className="mb-3 rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-[13px] text-red-200">{error}</p>}{notice && <p role="status" className="mb-3 rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-[13px] text-emerald-200">{notice}</p>}
    <section className={`${panel} mb-3 flex flex-wrap items-center justify-between gap-2 px-4 py-3`}>{steps.map((label, index) => <div key={label} className="flex min-w-[140px] flex-1 items-center gap-2"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-[13px] ${step === index + 1 ? "border-emerald-400 bg-emerald-500 text-white" : step > index + 1 ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300" : "border-white/25 text-white/70"}`}>{step > index + 1 ? "✓" : index + 1}</span><span className="min-w-0"><b className={`block text-[12px] ${step === index + 1 ? "text-emerald-300" : "text-white/85"}`}>{label}</b><small className="block truncate text-[10px] text-white/55">{["Choose and upload file", "Configure file columns", "Review imported data", "Complete the import"][index]}</small></span>{index < steps.length - 1 && <span className="mx-2 hidden h-px flex-1 bg-white/30 sm:block"/>}</div>)}</section>

    <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><section className={`${panel} p-4 sm:p-[18px]`}><h2 className="text-[19px] font-semibold">{step === 1 ? "Upload Bank Statement" : step === 2 ? "Map Statement Columns" : step === 3 ? "Preview & Verify Statement" : "Ready to Import"}</h2><p className="mt-0.5 text-[13px] text-white/65">{step === 1 ? "Import your bank statement (CSV or OFX) to start reconciliation." : step === 2 ? "Tell us which file columns contain the transaction details." : `Review ${previewRows.length} parsed entries before importing.`}</p>
      {step === 1 ? <button type="button" onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file && fileInput.current) { const transfer = new DataTransfer(); transfer.items.add(file); fileInput.current.files = transfer.files; void handleFile({ target: fileInput.current } as ChangeEvent<HTMLInputElement>); } }} className="mt-4 flex min-h-[260px] w-full flex-col items-center justify-center rounded-xl border border-dashed border-emerald-400/80 bg-emerald-500/[.04] p-6 text-center transition hover:bg-emerald-500/[.08]"><Icon name="upload" className="h-14 w-14 text-emerald-400"/><b className="mt-3 text-[16px]">{fileName || "Drag & drop your statement file here"}</b><span className="mt-1 text-[13px] text-white/60">or click to browse</span><span data-workspace-button="secondary" className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-white/[.14] px-5"><Icon name="file"/>Choose File</span><small className="mt-3 text-[11px] text-white/55">Supported formats: CSV, OFX<br/>Maximum file size: 10 MB</small><input ref={fileInput} hidden type="file" accept=".csv,.ofx,text/csv,application/x-ofx" onChange={handleFile}/></button>
      : step === 2 ? <div className="mt-4 space-y-3">{([ ["date", "Date"], ["description", "Description"], ["reference", "Reference ID"], ["amount", "Amount"] ] as const).map(([key, label]) => <label key={key} className="block text-[13px] font-medium">{label} Column<select value={columnMap[key]} onChange={(event) => setColumnMap((current) => ({ ...current, [key]: Number(event.target.value) }))} className={field}>{headers.map((header, index) => <option key={`${header}-${index}`} value={index}>{header || `Column ${index + 1}`}</option>)}</select></label>)}<p className="rounded-lg border border-blue-400/15 bg-blue-500/[.07] p-3 text-[12px] text-blue-200">{rawRows.length} rows detected in {fileName}</p></div>
      : <div className="mt-4 overflow-hidden rounded-lg border border-white/10"><div className="max-h-[290px] overflow-auto"><table className="w-full min-w-[530px] text-left text-[11px]"><thead className="sticky top-0 bg-[#25282a] text-white/65"><tr><th className="px-2 py-2">Date</th><th className="px-2 py-2">Description</th><th className="px-2 py-2">Reference</th><th className="px-2 py-2 text-right">Amount</th></tr></thead><tbody>{previewRows.slice(0, 50).map((row, index) => <tr key={`${row.reference}-${index}`} className="border-t border-white/10"><td className="px-2 py-2">{row.date}</td><td className="max-w-[160px] truncate px-2 py-2">{row.description}</td><td className="px-2 py-2">{row.reference || "Auto-generated"}</td><td className={`whitespace-nowrap px-2 py-2 text-right ${row.amount > 0 ? "text-emerald-300" : "text-red-300"}`}>{row.amount.toLocaleString("en-IN")}</td></tr>)}</tbody></table></div>{previewRows.length > 50 && <p className="border-t border-white/10 px-3 py-2 text-xs text-white/55">Showing 50 of {previewRows.length} rows. All valid rows will be imported.</p>}</div>}
    </section>

    <section className={`${panel} p-4 sm:p-[18px]`}><h2 className="text-[19px] font-semibold">Import Configuration</h2><p className="mt-0.5 text-[13px] text-white/65">Set import options for accurate matching and reconciliation.</p><label className="mt-4 block text-[13px] font-semibold">Bank Account <b className="text-red-400">*</b><select value={accountId} onChange={(event) => setAccountId(event.target.value)} className={field}>{accounts.filter((item) => item.kind === "Bank" && item.status !== "Locked").map((item) => <option key={item.id} value={item.id}>{item.name} {item.lastFour ? `•••• ${item.lastFour}` : ""}</option>)}</select></label><p className="mt-4 text-[13px] font-semibold">Statement Period <b className="text-red-400">*</b></p><div className="mt-1.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2"><input aria-label="Statement start date" required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={field.replace("mt-1.5", "")}/><span className="text-white/55">—</span><input aria-label="Statement end date" required type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className={field.replace("mt-1.5", "")}/></div><div className="mt-5 space-y-4"><div className="flex items-center gap-3"><Toggle checked={autoMatch} onChange={setAutoMatch} label="Auto-Match Transactions"/><span><b className="block text-[13px]">Auto-Match Transactions</b><small className="text-[12px] text-white/60">Automatically match statement entries with existing records.</small></span></div><div className="flex items-center gap-3"><Toggle checked={skipDuplicates} onChange={setSkipDuplicates} label="Skip Duplicate Entries"/><span><b className="block text-[13px]">Skip Duplicate Entries</b><small className="text-[12px] text-white/60">Ignore entries that were already imported for this period.</small></span></div></div><div className="mt-6 grid grid-cols-2 gap-2 text-[11px] text-white/65"><span>File: <b className="text-white">{fileName || "Not selected"}</b></span><span className="text-right">Parsed rows: <b className="text-white">{previewRows.length}</b></span></div></section></div>

    <section className="my-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{[{ icon: "file", title: "CSV, OFX", detail: "Supported formats", tone: "blue" }, { icon: "match", title: "Auto-Matching", detail: "Matches with existing records", tone: "green" }, { icon: "columns", title: "Column Mapping", detail: "Map your statement columns", tone: "purple" }, { icon: "shield", title: "Secure & Accurate", detail: "Your data is processed securely", tone: "amber" }].map((item) => <article key={item.title} className={`${panel} flex items-center gap-3 p-3`}><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${item.tone === "blue" ? "bg-blue-500/15 text-blue-300" : item.tone === "green" ? "bg-emerald-500/15 text-emerald-300" : item.tone === "purple" ? "bg-violet-500/15 text-violet-300" : "bg-amber-500/15 text-amber-300"}`}><Icon name={item.icon as "file" | "match" | "columns" | "shield"} className="h-6 w-6"/></span><span><b className="block text-[13px]">{item.title}</b><small className="text-[11px] text-white/55">{item.detail}</small></span></article>)}</section>

    <section className={`${panel} overflow-hidden p-3 sm:p-4`}><div><h2 className="text-[18px] font-semibold">Recent Imports</h2><p className="text-[12px] text-white/60">A history of your bank statement imports.</p></div><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-[11px]"><thead><tr className="bg-white/[.05] text-white/65"><th className="px-2 py-2 font-medium">Import Date</th><th className="px-2 py-2 font-medium">Bank Account</th><th className="px-2 py-2 font-medium">Statement Period</th><th className="px-2 py-2 font-medium">File Name</th><th className="px-2 py-2 text-right font-medium">Entries</th><th className="px-2 py-2 font-medium">Status</th><th className="px-2 py-2 text-right font-medium">Actions</th></tr></thead><tbody>{imports.length === 0 && <tr><td colSpan={7} className="px-2 py-4 text-center text-white/60">No statements have been imported yet.</td></tr>}{imports.map((record) => <tr key={record.id} className="border-b border-white/[.09]"><td className="whitespace-nowrap px-2 py-2.5">{record.date}</td><td className="px-2 py-2.5">{record.accountName}</td><td className="px-2 py-2.5">{record.period}</td><td className="px-2 py-2.5">{record.fileName}</td><td className="px-2 py-2.5 text-right">{record.entries}</td><td className="px-2 py-2.5"><span className={`rounded-full px-2 py-1 ${record.status === "Completed" ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>{record.status}</span></td><td className="relative px-2 py-2.5"><div className="flex justify-end gap-2"><button onClick={() => setRecentView(record)} aria-label={`View ${record.fileName}`} className="text-white/65 hover:text-white"><Icon name="eye" className="h-4 w-4"/></button><button onClick={() => setMenuId((current) => current === record.id ? null : record.id)} aria-label={`More actions for ${record.fileName}`} className="text-white/65 hover:text-white"><Icon name="dots" className="h-4 w-4"/></button></div>{menuId === record.id && <div className="absolute right-2 top-9 z-10 rounded-lg border border-white/15 bg-[#202326] p-1 shadow-xl"><button onClick={() => removeImport(record.id)} className="whitespace-nowrap rounded px-3 py-1.5 text-left text-[11px] text-red-300 hover:bg-white/[.06]">Remove history item</button></div>}</td></tr>)}</tbody></table></div></section>

    <div className="mt-4 flex flex-wrap justify-end gap-2"><Link data-workspace-button="secondary" href={backUrl} className="inline-flex h-10 items-center rounded-lg border border-white/[.16] bg-white/[.035] px-5 text-[13px] font-medium text-white hover:bg-white/[.08]">Cancel</Link>{step > 1 && <button data-workspace-button="secondary" onClick={() => { setError(""); setStep((current) => current - 1); }} className="h-10 rounded-lg border border-white/[.16] px-5 text-[13px] text-white hover:bg-white/[.08]">Back</button>}<button data-workspace-button="primary" onClick={goNext} disabled={!account || (step === 1 && !fileName)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-gradient-to-r from-[#27c997] to-[#15b982] px-5 text-[13px] font-semibold text-white hover:brightness-110 disabled:opacity-50">{step < 4 ? "Continue" : <><Icon name="upload"/>Import Statement</>}</button></div>

    {recentView && <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onMouseDown={(event) => { if (event.currentTarget === event.target) setRecentView(null); }}><section role="dialog" aria-modal="true" aria-labelledby="import-details-title" className="w-full max-w-md rounded-xl border border-white/15 bg-[#171a1b] p-5 shadow-2xl"><div className="flex items-start justify-between"><div><h2 id="import-details-title" className="font-semibold">Import details</h2><p className="mt-1 text-xs text-white/55">{recentView.fileName}</p></div><button onClick={() => setRecentView(null)} aria-label="Close" className="rounded p-1 text-white/60 hover:bg-white/10"><Icon name="close" className="h-4 w-4"/></button></div><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-3"><dt className="text-white/55">Bank account</dt><dd className="text-right">{recentView.accountName}</dd></div><div className="flex justify-between gap-3"><dt className="text-white/55">Statement period</dt><dd className="text-right">{recentView.period}</dd></div><div className="flex justify-between gap-3"><dt className="text-white/55">Imported entries</dt><dd>{recentView.entries}</dd></div><div className="flex justify-between gap-3"><dt className="text-white/55">Status</dt><dd>{recentView.status}</dd></div></dl><button data-workspace-button="secondary" onClick={() => setRecentView(null)} className="mt-5 h-9 w-full rounded-lg border border-white/15 text-sm text-white">Close</button></section></div>}
  </div>;
}
