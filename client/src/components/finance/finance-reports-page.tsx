"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { readReports, saveReports, subscribeToReports, downloadReport, type Report as SavedReport } from "@/components/reports/report-store";
import { cashPeriodBounds, currentDate, financePeriodDays, useWorkspaceFinance } from "@/lib/workspace-finance";

type ReportIconName =
  | "profit"
  | "cash"
  | "forecast"
  | "balance"
  | "tax"
  | "compliance"
  | "department";
type Report = {
  name: string;
  type: string;
  purpose: string;
  preview: "transactions" | "expenses" | "invoices";
  group: string;
  icon: ReportIconName;
  tone: "green" | "violet" | "amber" | "blue" | "orange";
};
type HistoryItem = {
  id: number;
  name: string;
  format: string;
  parameters: string;
  date: string;
};

const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#191c1d,#121516)] shadow-[0_5px_18px_rgba(0,0,0,.16)]";
const reports: Report[] = [
  {
    name: "Profit & Loss Source Transactions",
    type: "Profit & Loss",
    purpose: "Export ledger entries for preparing a profit and loss statement.",
    preview: "transactions",
    group: "Financial Summaries",
    icon: "profit",
    tone: "green",
  },
  {
    name: "Cash Flow Transactions",
    type: "Cash Flow",
    purpose: "Review recorded inflows and outflows by account and date.",
    preview: "transactions",
    group: "Financial Summaries",
    icon: "cash",
    tone: "violet",
  },
  {
    name: "Invoice Receivables Ageing",
    type: "Invoice Receivables Ageing",
    purpose: "See outstanding invoices and days overdue at the cutoff date.",
    preview: "invoices",
    group: "Financial Summaries",
    icon: "forecast",
    tone: "amber",
  },
  {
    name: "Balance Sheet Source Transactions",
    type: "Balance Sheet",
    purpose: "Export account activity for preparing a balance sheet.",
    preview: "transactions",
    group: "Accounts",
    icon: "balance",
    tone: "blue",
  },
  {
    name: "GST Review Transaction Register",
    type: "GST Summary",
    purpose: "Export ledger references and amounts for GST review.",
    preview: "transactions",
    group: "Compliance",
    icon: "tax",
    tone: "orange",
  },
  {
    name: "Vendor Expense Register",
    type: "Vendor Spends by Department",
    purpose: "Review vendor costs alongside approval and payment status.",
    preview: "expenses",
    group: "Expenses",
    icon: "department",
    tone: "amber",
  },
];
const sampleColumns = {
  transactions: [["Date", "2026-11-12"], ["Description", "Client payment"], ["Amount", "₹25,000"], ["Status", "Completed"]],
  expenses: [["Vendor", "Example Office Supplies"], ["Amount", "₹2,500"], ["Approval status", "Approved"], ["Payment status", "No payment recorded"]],
  invoices: [["Invoice", "INV-1001"], ["Customer", "Example Studio"], ["Outstanding", "₹15,000"], ["Days overdue", "12"]],
};
const noReports: SavedReport[] = [];
const toneClasses: Record<Report["tone"], string> = {
  green: "bg-emerald-500/15 text-emerald-300",
  violet: "bg-violet-500/15 text-violet-300",
  amber: "bg-amber-500/15 text-amber-300",
  blue: "bg-blue-500/15 text-blue-300",
  orange: "bg-orange-500/15 text-orange-300",
};

const departments = ["Development", "Finance", "Operations", "Design"];

const reportIconPaths: Record<ReportIconName, string[]> = {
  profit: ["M4 19V9h4v10M10 19V5h4v14M16 19v-7h4v7", "M3 21h18"],
  cash: ["M4 19V5h16v14z", "M7 15l3-4 3 2 4-5", "M14 8h3v3"],
  forecast: ["M4 19h16", "M6 16l4-5 3 3 5-8", "M15 6h3v3"],
  balance: [
    "M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
    "M14 3v5h5",
    "M8 12h8M8 16h8",
  ],
  tax: [
    "M6 3h8l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z",
    "M14 3v5h5",
    "M8 12h2m2 0h4M8 16h2m2 0h4",
  ],
  compliance: [
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z",
    "M3.5 9h17M3.5 15h17",
    "M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18",
  ],
  department: [
    "M4 20V6l8-3v17M12 10h8v10M2 20h20",
    "M7 8h2m-2 4h2m-2 4h2m7-1h1m-1 3h1",
  ],
};

function ReportIcon({ name }: { name: ReportIconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[19px] w-[19px]"
    >
      {reportIconPaths[name].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

function PageIcon({
  name,
  className = "h-4 w-4",
}: {
  name: "plus" | "close" | "pdf" | "csv" | "download" | "mail" | "chevron";
  className?: string;
}) {
  const paths: Record<typeof name, string> = {
    plus: "M12 5v14M5 12h14",
    close: "m6 6 12 12M18 6 6 18",
    pdf: "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M8 14h8M8 17h5",
    csv: "M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 3v5h5M8 12h8M8 16h8M12 12v7",
    download: "M12 3v12m0 0 4-4m-4 4-4-4M5 17v4h14v-4",
    mail: "M3 5h18v14H3zM3 6l9 7 9-7",
    chevron: "m6 9 6 6 6-6",
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={paths[name]} />
    </svg>
  );
}

export default function FinanceReportsPage() {
  const [reportType, setReportType] = useState("Vendor Spends by Department");
  const selectedReport = reports.find((report) => report.type === reportType) ?? reports[0];
  const [dateFrom, setDateFrom] = useState(() => new Date(cashPeriodBounds(30).start).toISOString().slice(0, 10));
  const [dateTo, setDateTo] = useState(currentDate);
  const datePresets = ["Last 30 Days", "Last 90 Days", "Last 365 Days"];
  const preset = dateTo === currentDate() ? datePresets.find((range) =>
    dateFrom === new Date(cashPeriodBounds(financePeriodDays(range)).start).toISOString().slice(0, 10)) : undefined;
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const { cash } = useWorkspaceFinance();
  const accounts = cash.accounts.map((account) => account.name);
  const saved = useSyncExternalStore(subscribeToReports, readReports, () => noReports);
  const history: HistoryItem[] = saved.filter((row) => row.status === "Ready").map((row) => ({
    id: row.id, name: row.name, format: row.format, date: row.generatedOn,
    parameters: [row.from, row.to].filter(Boolean).join(" to "),
  }));
  const [message, setMessage] = useState("");
  const grouped = useMemo(
    () => Array.from(new Set(reports.map((report) => report.group))),
    [],
  );

  function toggleItem(
    value: string,
    selected: string[],
    update: (next: string[]) => void,
  ) {
    update(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value],
    );
  }

  async function generateReport() {
    if (!dateFrom || !dateTo || dateFrom > dateTo) { setMessage("Choose a valid report date range."); return; }
    const item: SavedReport = { id: Date.now(), name: selectedReport.name, category: selectedReport.type, generatedOn: currentDate(), format: "CSV", status: "Ready",
      from: dateFrom, to: dateTo, accounts: cash.accounts.filter((row) => selectedAccounts.includes(row.name)).map((row) => row.id), departments: selectedDepartments };
    if (await saveReports([item, ...readReports()])) setMessage(selectedReport.name + " generated successfully.");
  }

  return (
    <main
      style={{
        fontFamily: '"Arial Narrow", "Roboto Condensed", Arial, sans-serif',
        fontStretch: "condensed",
      }}
      className="w-full min-w-0 space-y-2.5 px-3 pb-6 pt-4 text-white sm:px-4 lg:px-[17px]"
    >
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight">Reports</h1>
          <p className="text-sm text-white/60">
            Generate and download comprehensive operational and financial
            summaries.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Report date range"
            value={preset ?? ""}
            onChange={(event) => {
              if (!event.target.value) return;
              setDateFrom(new Date(cashPeriodBounds(financePeriodDays(event.target.value)).start).toISOString().slice(0, 10));
              setDateTo(currentDate());
            }}
            className="h-9 rounded-lg border border-white/[.14] bg-[#191c1e] px-3 text-sm"
          >
            <option value="" disabled>Custom range</option>
            {datePresets.map((range) => <option key={range}>{range}</option>)}
          </select>
          <button
            data-workspace-button="primary"
            onClick={generateReport}
            className="h-9 rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] px-4 text-sm font-semibold text-white hover:brightness-110"
          >
            <PageIcon
              name="plus"
              className="mr-1 inline h-4 w-4 align-[-3px]"
            />
            Create Report
          </button>
        </div>
      </header>
      {message && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200"
        >
          {message}
          <button
            onClick={() => setMessage("")}
            aria-label="Dismiss"
            className="rounded p-1 hover:bg-white/10"
          >
            <PageIcon name="close" />
          </button>
        </div>
      )}

      <section className="grid gap-2.5 xl:grid-cols-[minmax(0,1.95fr)_minmax(300px,.95fr)]">
        <article className={`${panel} h-[555px] overflow-y-auto p-[10px]`}>
          <h2 className="text-[20px] font-medium leading-6">Reports Library</h2>
          <div className="mt-3 space-y-4">
            {grouped.map((group) => (
              <section key={group}>
                <h3 className="mb-2 text-base text-white/85">{group}</h3>
                <div
                  className={`grid gap-2 ${group === "Financial Summaries" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}
                >
                  {reports
                    .filter((report) => report.group === group)
                    .map((report) => (
                      <button
                        key={report.type}
                        type="button"
                        aria-pressed={reportType === report.type}
                        onClick={() => {
                          setReportType(report.type);
                          setMessage(
                            `${report.name} selected. Choose your filters and create the report.`,
                          );
                        }}
                        className={`group flex min-h-[90px] items-start gap-2 rounded-[9px] border p-[10px] text-left transition ${reportType === report.type ? "border-emerald-400/50 bg-emerald-500/[.06]" : "border-white/[.12] bg-white/[.015] hover:border-white/25 hover:bg-white/[.04]"}`}
                      >
                        <span
                          className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-sm ${toneClasses[report.tone]}`}
                        >
                          <ReportIcon name={report.icon} />
                        </span>
                        <span className="min-w-0">
                          <strong className="block text-[16px] font-medium leading-[19px]">
                            {report.name}
                          </strong>
                          <small className="mt-0.5 block text-[14px] leading-[17px] text-white/55">
                            {report.purpose}
                          </small>
                        </span>
                      </button>
                    ))}
                </div>
              </section>
            ))}
          </div>
        </article>

        <aside className={`${panel} h-[555px] overflow-y-auto p-[10px]`}>
          <h2 className="text-xl font-medium">Generate Custom Report</h2>
          <label className="mt-3 block text-sm text-white/80">
            Report Type
            <select
              value={reportType}
              onChange={(event) => setReportType(event.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-white/[.13] bg-[#202325] px-2 text-sm text-white"
            >
              {reports.map(({ type, name }) => (
                <option key={type} value={type}>{name}</option>
              ))}
            </select>
          </label>
          <section aria-label="Sample preview" className="mt-3 rounded-md border border-white/10 bg-white/[.025] p-3">
            <h3 className="text-sm font-semibold">Sample preview</h3>
            <p className="mt-1 text-xs text-white/65">Example data for {selectedReport.name}.</p>
            <dl className="mt-2 divide-y divide-white/10 text-xs">
              {sampleColumns[selectedReport.preview].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3 py-1.5">
                  <dt className="text-white/65">{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-sm text-white/80">
              Date Range
              <input
                aria-label="Start date"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-white/[.13] bg-[#202325] px-2 text-xs text-white"
              />
            </label>
            <label className="text-sm text-white/80">
              &nbsp;
              <input
                aria-label="End date"
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-white/[.13] bg-[#202325] px-2 text-xs text-white"
              />
            </label>
          </div>
          <fieldset className="mt-3">
            <legend className="text-sm text-white/80">Accounts</legend>
            <div className="relative mt-1 flex min-h-[54px] flex-wrap gap-1 rounded-md border border-white/[.13] bg-[#202325] p-1.5 pr-8">
              {accounts.map((account) => (
                <button
                  type="button"
                  key={account}
                  onClick={() =>
                    toggleItem(account, selectedAccounts, setSelectedAccounts)
                  }
                  aria-pressed={selectedAccounts.includes(account)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${selectedAccounts.includes(account) ? "border-white/10 bg-white/[.12] text-white" : "border-transparent text-white/45 hover:bg-white/[.06]"}`}
                >
                  {account}
                  {selectedAccounts.includes(account) ? <PageIcon name="close" className="h-3 w-3 text-white/55" /> : null}
                </button>
              ))}             <PageIcon name="chevron" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />            </div>
          </fieldset>
          <fieldset className="mt-3">
            <legend className="text-sm text-white/80">Departments</legend>
            <div className="relative mt-1 flex min-h-[54px] flex-wrap gap-1 rounded-md border border-white/[.13] bg-[#202325] p-1.5 pr-8">
              {departments.map((department) => (
                <button
                  type="button"
                  key={department}
                  onClick={() =>
                    toggleItem(
                      department,
                      selectedDepartments,
                      setSelectedDepartments,
                    )
                  }
                  aria-pressed={selectedDepartments.includes(department)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${selectedDepartments.includes(department) ? "border-white/10 bg-white/[.12] text-white" : "border-transparent text-white/45 hover:bg-white/[.06]"}`}
                >
                  {department}
                  {selectedDepartments.includes(department) ? <PageIcon name="close" className="h-3 w-3 text-white/55" /> : null}
                </button>
              ))}             <PageIcon name="chevron" className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55" />          </div>
          </fieldset>
          <button
            data-workspace-button="primary"
            onClick={generateReport}
            className="mt-4 h-10 w-full rounded-lg bg-gradient-to-r from-[#35d1a3] to-[#20bd8f] text-sm font-semibold text-white hover:brightness-110"
          >
            Generate Report
          </button>
        </aside>
      </section>

      <section className={`${panel} overflow-hidden p-3 sm:p-4`}>
        <h2 className="text-xl font-medium">
          Recent Report Generation History
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-y border-white/[.1] bg-white/[.04] text-white/55">
                <th className="px-2 py-2 font-medium">Report Name</th>
                <th className="px-2 py-2 font-medium">Format</th>
                <th className="px-2 py-2 font-medium">Parameters</th>
                <th className="px-2 py-2 font-medium">Generated By</th>
                <th className="px-2 py-2 font-medium">Date</th>
                <th className="px-2 py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item, index) => (
                <tr
                  key={`${item.name}-${item.date}-${index}`}
                  className="border-b border-white/[.09]"
                >
                  <td className="max-w-[260px] truncate px-2 py-2.5">
                    {item.name}
                  </td>
                  <td className="px-2 py-2.5">
                    <span
                      className={
                        item.format === "PDF"
                          ? "text-rose-300"
                          : "text-emerald-300"
                      }
                    >
                      <PageIcon name={item.format === "PDF" ? "pdf" : "csv"} />
                    </span>
                    　{item.format}
                  </td>
                  <td className="max-w-[240px] truncate px-2 py-2.5 text-white/60">
                    {item.parameters}
                  </td>
                  <td className="px-2 py-2.5">Finance Manager</td>
                  <td className="whitespace-nowrap px-2 py-2.5">{item.date}</td>
                  <td className="px-2 py-2.5">
                    <div className="flex gap-1.5">
                      <button
                        data-workspace-button="secondary"
                        onClick={() => downloadReport(item)}
                        className="inline-flex items-center rounded-md border border-white/[.12] px-2 py-1 text-xs text-white/80 hover:bg-white/[.07]"
                      >
                        <PageIcon
                          name="download"
                          className="mr-1 h-3.5 w-3.5"
                        />
                        Download
                      </button>
                      <button
                        data-workspace-button="secondary"
                        onClick={() => {
                          window.location.href = `mailto:?subject=${encodeURIComponent(item.name)}&body=${encodeURIComponent(`Report ${item.name} is ready.`)}`;
                          setMessage(`Email draft prepared for ${item.name}.`);
                        }}
                        className="inline-flex items-center rounded-md border border-white/[.12] px-2 py-1 text-xs text-white/80 hover:bg-white/[.07]"
                      >
                        <PageIcon name="mail" className="mr-1 h-3.5 w-3.5" />
                        Email
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
