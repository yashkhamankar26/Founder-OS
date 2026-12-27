"use client";

import { invoiceBalance, useWorkspaceFinance } from "@/lib/workspace-finance";
import { getWorkspace } from "@/lib/workspace-state";
import { downloadReport } from "@/components/reports/report-store";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardIcon } from "@/app/(workspace)/[orgSlug]/admin/admin-shell";
import { initialReports, readReports, subscribeToReports, type Report } from "@/components/reports/report-store";

type ClientLine = { client: string; invoices: number; invoiced: number; collected: number; outstanding: number; status: "Paid" | "Overdue" | "Due Soon" };
const invoiceLines: ClientLine[] = [
  { client: "TechNova Solutions", invoices: 4, invoiced: 250000, collected: 250000, outstanding: 0, status: "Paid" },
  { client: "Digital Growth Co.", invoices: 3, invoiced: 180000, collected: 95000, outstanding: 85000, status: "Overdue" },
  { client: "Creative Minds Pvt. Ltd.", invoices: 2, invoiced: 120000, collected: 120000, outstanding: 0, status: "Paid" },
  { client: "Bright Future Technologies", invoices: 2, invoiced: 165000, collected: 110000, outstanding: 55000, status: "Due Soon" },
  { client: "Apex Retail India", invoices: 1, invoiced: 135000, collected: 85000, outstanding: 50000, status: "Overdue" },
];
const money = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const panel = "rounded-[11px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";

function SummaryCard({ title, value, note, icon, tone }: { title: string; value: string; note: string; icon: "invoices" | "team" | "customers" | "expenses"; tone: string }) {
  return <article className={`rounded-[11px] border p-3.5 ${tone}`}><div className="flex items-center justify-between gap-2 text-[13px]"><span>{title}</span><span className="grid h-8 w-8 place-items-center rounded-full bg-white/15"><DashboardIcon name={icon} className="h-4 w-4"/></span></div><strong className="mt-1 block text-[25px] leading-none">{value}</strong><p className="mt-1 text-[11px] text-white/65">{note}</p></article>;
}

function exportCsv(report: Report) { void downloadReport(report); }

export default function ReportDetailsPage({ reportId }: { reportId: string }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const reports = useSyncExternalStore(subscribeToReports, readReports, () => initialReports);
  const report = reports.find((item) => String(item.id) === reportId);
  const [notice, setNotice] = useState("");
  const { invoices } = useWorkspaceFinance();
  const listPath = `/${encodeURIComponent(orgSlug)}/admin/reports`;
  if (!report) return <div className="px-4 py-8 text-white"><p className="text-xs text-white/55">Dashboard&nbsp; / &nbsp;Reports</p><h1 className="mt-4 text-2xl font-semibold">Report not found</h1><p className="mt-1 text-sm text-white/60">This saved report is unavailable.</p><Link data-workspace-button="secondary" href={listPath} className="mt-5 inline-flex rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]">← Back to Reports</Link></div>;

  const statusClass = report.status === "Ready" ? "border-emerald-400/25 bg-emerald-500/20 text-emerald-300" : report.status === "Draft" ? "border-violet-400/25 bg-violet-500/20 text-violet-300" : report.status === "Processing" ? "border-amber-400/25 bg-amber-500/20 text-amber-300" : "border-rose-400/25 bg-rose-500/20 text-rose-300";
  const rows = invoices.filter((row) => row.status !== "Draft" && (!report.from || row.issueDate >= report.from) && (!report.to || row.issueDate <= report.to));
  const groups = new Map<string, { client: string; invoices: number; invoiced: number; collected: number; outstanding: number; status: string }>();
  for (const invoice of rows) {
    const summary = groups.get(invoice.client) || { client: invoice.client, invoices: 0, invoiced: 0, collected: 0, outstanding: 0, status: "Paid" };
    summary.invoices += 1;
    summary.invoiced += invoice.amount;
    summary.outstanding += invoiceBalance(invoice);
    summary.collected += invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0);
    if (invoice.status === "Overdue") summary.status = "Overdue";
    else if (invoice.status === "Pending" && summary.status === "Paid") summary.status = "Pending";
    groups.set(invoice.client, summary);
  }
  const invoiceLines = [...groups.values()];
  const totalInvoiced = invoiceLines.reduce((sum, item) => sum + item.invoiced, 0);
  const collected = invoiceLines.reduce((sum, item) => sum + item.collected, 0);
  const overdue = invoiceLines.reduce((sum, item) => sum + item.outstanding, 0);
  const reportCode = `RPT-2026-${String(103 + report.id).padStart(3, "0")}`;
  function shareReport() {
    const url = window.location.href;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => showNotice("Report link copied to clipboard.")).catch(() => showNotice(url));
    else showNotice(url);
  }
  function showNotice(message: string) { setNotice(message); window.setTimeout(() => setNotice(""), 3000); }

  return <div className="admin-report-print bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
    <p className="mb-3 text-[12px] text-white/60">Dashboard&nbsp; / &nbsp;<Link href={listPath} className="hover:text-white">Reports</Link>&nbsp; / &nbsp;<span className="text-white">{report.name}</span></p>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><Link data-workspace-button="secondary" href={listPath} className="report-no-print inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]">← Back to Reports</Link><div><h1 className="flex flex-wrap items-center gap-2 text-[22px] font-bold tracking-[-.025em]">{report.name}<span className={`rounded-full border px-2 py-1 text-[10px] font-medium ${statusClass}`}>● {report.status}</span><span className="rounded-full border border-white/[.12] bg-white/[.05] px-2 py-1 text-[10px] text-white/60">{report.format} · 2.4 MB</span></h1><p className="mt-1 text-[13px] text-white/60">Generated on {report.generatedOn} · {report.category} Operational Summary for {getWorkspace()?.name ?? "this workspace"}</p></div></div>
      <div className="report-no-print flex flex-wrap gap-2"><button data-workspace-button="secondary" onClick={shareReport} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"><DashboardIcon name="team" className="h-4 w-4"/>Share Report</button><button data-workspace-button="secondary" onClick={() => exportCsv(report)} disabled={report.status !== "Ready"} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07] disabled:opacity-40"><DashboardIcon name="receipt" className="h-4 w-4"/>Export CSV</button><button data-workspace-button="primary" onClick={() => window.print()} disabled={report.status !== "Ready"} className="inline-flex h-[34px] items-center gap-2 rounded-[7px] bg-[#20b987] px-3 text-[12px] font-medium hover:bg-[#36c99b] disabled:opacity-40"><DashboardIcon name="receipt" className="h-4 w-4"/>Download PDF</button></div>
    </div>
    <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4"><SummaryCard title="Total Invoiced" value={money(totalInvoiced)} note={rows.length + " invoices"} icon="invoices" tone="border-[#37a980] bg-gradient-to-br from-[#12563f] to-[#164e3f] text-[#e9fff5]"/><SummaryCard title="Collected Amount" value={money(collected)} note={`${(totalInvoiced ? (collected / totalInvoiced) * 100 : 0).toFixed(1)}% collection rate`} icon="invoices" tone="border-[#447fbd] bg-gradient-to-br from-[#163c65] to-[#1c4167] text-[#edf6ff]"/><SummaryCard title="Overdue Balance" value={money(overdue)} note={rows.filter((row) => row.status === "Overdue").length + " overdue invoices"} icon="expenses" tone="border-[#b68a37] bg-gradient-to-br from-[#583e13] to-[#52390f] text-[#fff6db]"/><SummaryCard title="Active Billed Clients" value={String(invoiceLines.length)} note="Customers billed" icon="customers" tone="border-[#79529a] bg-gradient-to-br from-[#4c2855] to-[#482650] text-[#fff1ff]"/></div>
    <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.9fr)_minmax(300px,.98fr)]">
      <section className={`${panel} p-3.5 sm:p-4`}><h2 className="mb-3 text-[15px] font-semibold">Report Data Breakdown — Client Invoicing Summary</h2><div className="overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-[12px]"><thead><tr className="bg-white/[.075] text-white/65">{["Client Name", "Invoices", "Total Invoiced", "Collected", "Outstanding", "Status"].map((label) => <th key={label} className={`px-2.5 py-2 font-medium ${label !== "Client Name" ? "text-right" : ""}`}>{label}</th>)}</tr></thead><tbody>{invoiceLines.map((row) => <tr key={row.client} className="border-b border-white/[.1] last:border-0"><td className="px-2.5 py-[11px]">{row.client}</td><td className="px-2.5 py-[11px] text-right">{row.invoices}</td><td className="whitespace-nowrap px-2.5 py-[11px] text-right">{money(row.invoiced)}</td><td className="whitespace-nowrap px-2.5 py-[11px] text-right">{money(row.collected)}</td><td className="whitespace-nowrap px-2.5 py-[11px] text-right">{money(row.outstanding)}</td><td className="px-2.5 py-[11px] text-right"><span className={`rounded-full border px-2 py-1 text-[10px] ${row.status === "Paid" ? "border-emerald-400/25 bg-emerald-500/15 text-emerald-300" : row.status === "Overdue" ? "border-rose-400/25 bg-rose-500/15 text-rose-300" : "border-amber-400/25 bg-amber-500/15 text-amber-300"}`}>{row.status}</span></td></tr>)}</tbody><tfoot><tr className="border-t border-white/[.13] font-semibold"><td className="px-2.5 py-3">Total</td><td className="px-2.5 py-3 text-right">{rows.length}</td><td className="px-2.5 py-3 text-right">{money(totalInvoiced)}</td><td className="px-2.5 py-3 text-right">{money(collected)}</td><td className="px-2.5 py-3 text-right">{money(totalInvoiced - collected)}</td><td/></tr></tfoot></table></div><div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2.5 text-[11px] text-amber-100"><span>ⓘ</span><p><strong>Key Operational Takeaway:</strong> {invoiceLines.filter((row) => row.status === "Overdue").length} overdue accounts require follow-up totaling {money(overdue)}.</p></div></section>
      <div className="grid gap-[10px]"><section className={`${panel} p-4`}><h2 className="mb-2 text-[15px] font-semibold">Report Metadata &amp; Scope</h2><dl className="space-y-1 text-[11px]">{[["Report ID", reportCode], ["Category", report.category], ["Date Range", [report.from, report.to].filter(Boolean).join(" to ") || "All dates"], ["Generated By", "Organization Admin"], ["Format", `${report.format} & CSV`], ["Access Scope", "Operational Summary Only"]].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-white/[.08] py-1.5 last:border-0"><dt className="text-white/55">{label}</dt><dd className="text-right">{value}</dd></div>)}</dl></section><section className={`${panel} p-4`}><h2 className="mb-3 text-[15px] font-semibold">Export &amp; Distribution History</h2><ol className="space-y-3">{[{ title: report.status === "Ready" ? "Report ready for download" : "Report saved", time: report.generatedOn }].map((event, index) => <li key={event.title} className="relative flex gap-2.5 text-[11px] before:absolute before:bottom-[-12px] before:left-[4px] before:top-[12px] before:w-px before:bg-white/15 last:before:hidden"><span className={`relative z-10 mt-1 h-2 w-2 shrink-0 rounded-full ${index === 0 ? "bg-emerald-400" : "bg-white/30"}`}/><span>{event.title}<small className="mt-0.5 block text-white/50">{event.time}</small></span></li>)}</ol></section></div>
    </div>
    {notice && <div role="status" className="report-no-print fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg">{notice}</div>}
    <style jsx global>{`@media print { body * { visibility: hidden !important; } .admin-report-print, .admin-report-print * { visibility: visible !important; } .admin-report-print { position: absolute; inset: 0; width: 100%; color: #111 !important; background: #fff !important; } .admin-report-print * { color: #111 !important; border-color: #bbb !important; background-color: #fff !important; box-shadow: none !important; } .report-no-print { display:none !important; } }`}</style>
  </div>;
}
