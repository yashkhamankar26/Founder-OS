"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { DashboardIcon } from "@/app/(workspace)/[orgSlug]/admin/admin-shell";
import { readReports, saveReports, type Report } from "@/components/reports/report-store";

const panel = "rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const input = "h-[36px] w-full rounded-[7px] border border-white/[.14] bg-[#151818] px-2.5 text-[12px] text-white outline-none focus:border-[#32bd92]";
const field = "block text-[11px] font-medium text-white/90";
const choices = ["Invoices & Revenue", "Expenses & Approval", "Customer Management", "Operations & Culture", "Team & Workspace"];

type Frequency = "Weekly" | "Monthly" | "Quarterly";

export default function ScheduleReportPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const reportsPath = `/${encodeURIComponent(orgSlug)}/admin/reports`;
  const [name, setName] = useState("Monthly Department Expense & Approval Summary");
  const [category, setCategory] = useState("Expenses & Approval");
  const [scope, setScope] = useState("All Departments (Dev, Ops, Finance, Design)");
  const [windowRange, setWindowRange] = useState("Previous Calendar Month");
  const [execution, setExecution] = useState("1st day of month at 09:00 AM IST");
  const [format, setFormat] = useState<Report["format"]>("CSV");
  const [frequency, setFrequency] = useState<Frequency>("Monthly");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState("");
  const [notice, setNotice] = useState("");
  const nextRun = useMemo(() => {
    const now = new Date();
    if (frequency === "Weekly") now.setDate(now.getDate() + ((8 - now.getDay()) % 7 || 7));
    else if (frequency === "Monthly") { now.setMonth(now.getMonth() + 1, 1); }
    else { now.setMonth(Math.floor(now.getMonth() / 3) * 3 + 3, 1); }
    const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
    const run = new Date(day + (execution.includes("06:00 PM") ? "T18:00:00+05:30" : "T09:00:00+05:30"));
    return run.toISOString();
  }, [execution, frequency]);

  function addRecipient(value = recipientInput) {
    const email = value.trim().replace(/,$/, "");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    setRecipients((current) => current.includes(email) ? current : [...current, email]);
    setRecipientInput("");
  }

  async function save(event: FormEvent<HTMLFormElement>, state: "Draft" | "Active") {
    event.preventDefault();
    const newReport: Report = {
      id: Date.now(), name: name.trim(), category, generatedOn: "Not generated",
      format: "CSV", status: "Draft", schedule: frequency, nextRunAt: nextRun,
      scheduleState: state, scope, reportingWindow: windowRange, execution,
      recipients,
    };
    if (!(await saveReports([newReport, ...readReports()]))) return;
    setNotice(state === "Active" ? "Report schedule activated." : "Schedule saved as a draft.");
    window.setTimeout(() => router.push(reportsPath), 550);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    save(event, submitter?.value === "Draft" ? "Draft" : "Active");
  }

  const activeSchedules = readReports().filter((report) => report.scheduleState === "Active");
  const scheduleExamples = activeSchedules;
  const cadence = frequency === "Weekly" ? "Every Monday • 09:00 AM IST" : frequency === "Monthly" ? "Monthly • 1st at 09:00 AM IST" : "Quarterly • 1st of quarter at 09:00 AM IST";

  return <main className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
    <div className="mb-3 flex items-center justify-between gap-3 text-[12px] text-white/55"><p>Dashboard&nbsp; / &nbsp;<Link href={reportsPath} className="hover:text-white">Reports</Link>&nbsp; / &nbsp;<span className="text-white">Schedule Report</span></p><select aria-label="Date range" className="h-[30px] rounded-[7px] border border-white/[.12] bg-[#191a1a] px-2 text-[11px] text-white"><option>Last 30 Days</option><option>Last 90 Days</option><option>This Year</option></select></div>
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex flex-wrap items-center gap-3"><Link data-workspace-button="secondary" href={reportsPath} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]">←&nbsp; Back to Reports</Link><h1 className="text-[24px] font-bold tracking-[-.025em] sm:text-[28px]">Schedule Operational Report</h1></div><p className="mt-1 text-[13px] text-white/60">Configure automated operational summaries for customers, invoices, expenses, and team activity.</p></div>
      <div className="flex gap-2"><button data-workspace-button="secondary" form="schedule-report-form" type="submit" name="scheduleAction" value="Draft" className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.14] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"><DashboardIcon name="receipt" className="h-4 w-4"/>Save as Draft</button><button data-workspace-button="primary" form="schedule-report-form" type="submit" name="scheduleAction" value="Active" className="inline-flex h-[34px] items-center gap-2 rounded-[7px] bg-[#20b987] px-3 text-[12px] font-medium hover:bg-[#36c99b]"><DashboardIcon name="receipt" className="h-4 w-4"/>Activate Schedule</button></div>
    </header>

    <form id="schedule-report-form" onSubmit={handleSubmit} className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.85fr)_minmax(310px,1fr)]">
      <section className={`${panel} p-4 sm:p-[18px]`}>
        <h2 className="mb-5 text-[15px] font-semibold">Report Configuration &amp; Cadence</h2>
        <label className={field}>Report Name<input required value={name} onChange={(event) => setName(event.target.value)} className={`${input} mt-1.5`} /></label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={field}>Report Category<select value={category} onChange={(event) => setCategory(event.target.value)} className={`${input} mt-1.5`}>{choices.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className={field}>Data Scope / Department Filter<select value={scope} onChange={(event) => setScope(event.target.value)} className={`${input} mt-1.5`}>{["All Departments (Dev, Ops, Finance, Design)", "Development", "Operations", "Finance", "Design", "Selected Departments"].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className={field}>Reporting Window<select value={windowRange} onChange={(event) => setWindowRange(event.target.value)} className={`${input} mt-1.5`}>{["Previous Calendar Month", "Previous 30 Days", "Current Quarter", "Previous Quarter", "Year to Date"].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className={field}>Execution Day &amp; Time<select value={execution} onChange={(event) => setExecution(event.target.value)} className={`${input} mt-1.5`}>{["1st day of month at 09:00 AM IST", "Monday at 09:00 AM IST", "1st day of quarter at 09:00 AM IST", "Last day of month at 06:00 PM IST"].map((value) => <option key={value}>{value}</option>)}</select></label>
        </div>
        <fieldset className="mt-4"><legend className={`${field} mb-2`}>Export File Format</legend><div className="flex flex-wrap gap-2">{(["CSV"] as const).map((value) => <button type="button" key={value} onClick={() => setFormat(value)} className={`inline-flex h-[36px] items-center gap-2 rounded-[7px] border px-3 text-[12px] ${format === value ? "border-[#36bd91] bg-[#12392e] text-[#57d4a7]" : "border-white/[.14] bg-[#151818] text-white/75 hover:border-white/25"}`}>{format === value ? "✓" : <DashboardIcon name="receipt" className="h-4 w-4"/>}{value}</button>)}</div></fieldset>
        <fieldset className="mt-4"><legend className={`${field} mb-2`}>Delivery Frequency</legend><div className="flex flex-wrap gap-2">{(["Weekly", "Monthly", "Quarterly"] as const).map((value) => <button type="button" key={value} onClick={() => setFrequency(value)} className={`inline-flex h-[36px] items-center gap-2 rounded-[7px] border px-3 text-[12px] ${frequency === value ? "border-[#36bd91] bg-[#12392e] text-[#57d4a7]" : "border-white/[.14] bg-[#151818] text-white/75 hover:border-white/25"}`}>{frequency === value ? "✓" : "◷"}{value}</button>)}</div></fieldset>
        <label className={`${field} mt-4`}>Recipients / Email Distribution<div className="mt-1.5 flex min-h-[56px] flex-wrap items-center gap-1.5 rounded-[7px] border border-white/[.14] bg-[#151818] p-2 focus-within:border-[#32bd92]">{recipients.map((email) => <span key={email} className="inline-flex items-center gap-2 rounded-full border border-white/[.12] bg-[#25292a] px-2 py-1 text-[11px]">{email}<button type="button" aria-label={`Remove ${email}`} onClick={() => setRecipients((current) => current.filter((item) => item !== email))} className="text-white/50 hover:text-white">×</button></span>)}<input aria-label="Add recipient email" value={recipientInput} onChange={(event) => setRecipientInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addRecipient(); } }} onBlur={() => recipientInput && addRecipient()} className="min-w-[160px] flex-1 bg-transparent px-1 py-1 text-[11px] outline-none placeholder:text-white/40" placeholder="Add workspace member or email..."/></div><span className="mt-1 block font-normal text-white/45">Add a valid email and press Enter to include a recipient.</span></label>
        <label className={`${field} mt-4`}>Access Scope<select className={`${input} mt-1.5`} defaultValue="Operational Summary Only"><option>Operational Summary Only</option><option>Department Managers</option><option>Workspace Admins</option></select></label>
      </section>

      <aside className="grid gap-[12px]">
        <section className={`${panel} p-4`}><h2 className="mb-3 text-[15px] font-semibold">Schedule Preview &amp; Delivery</h2><dl className="space-y-0 text-[11px]">{[["Report Title", name || "Untitled report"], ["Category", category], ["Cadence", cadence], ["Next Run Date", nextRun], ["Output Format", format === "PDF" ? "PDF Document" : format], ["Recipients", `${recipients.length} workspace ${recipients.length === 1 ? "member" : "members"}`], ["Access Scope", "Operational Summary Only"]].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 border-b border-white/[.09] py-2 last:border-0"><dt className="shrink-0 text-white/55">{label}</dt><dd className="text-right text-white/90">{label === "Category" ? <span className="rounded-full bg-amber-500/20 px-2 py-1 text-[10px] text-amber-200">{value}</span> : label === "Next Run Date" ? <span className="rounded-full bg-emerald-500/20 px-2 py-1 text-[10px] text-emerald-300">▣ {value}</span> : value}</dd></div>)}</dl></section>
        <section className={`${panel} p-4`}><h2 className="text-[15px] font-semibold">Active Scheduled Reports</h2><p className="mb-2 text-[11px] text-white/50">Existing automated schedules</p><div className="divide-y divide-white/[.09]">{scheduleExamples.map((report) => <div key={report.id} className="flex items-center gap-2 py-2.5"><DashboardIcon name="receipt" className="h-4 w-4 shrink-0 text-white/60"/><div className="min-w-0 flex-1"><p className="truncate text-[11px]">{report.name}</p><p className="truncate text-[10px] text-white/50">{report.schedule}{"recipients" in report ? ` · Sent to ${report.recipients?.length ?? 0} recipients` : ""}</p></div><span className="rounded-full bg-emerald-500/20 px-2 py-1 text-[10px] text-emerald-300">Active</span></div>)}</div><Link href={reportsPath} className="mt-2 inline-flex text-[11px] text-white/75 hover:text-emerald-300">Manage existing schedules ({scheduleExamples.length}) →</Link></section>
      </aside>
    </form>
    {notice && <div role="status" className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg">{notice}</div>}
  </main>;
}
