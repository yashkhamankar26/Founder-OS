"use client";

import { cashSeries, currency, useWorkspaceFinance } from "@/lib/workspace-finance";
import { readCustomers } from "../../owner/customers/customer-store";
import { readTeam } from "../../owner/team-store";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardIcon, useAdminShell } from "../admin-shell";
import { downloadReport, initialReports, readReports, saveReports, subscribeToReports, type Report, type ReportStatus } from "@/components/reports/report-store";

const panel = "rounded-[12px] border border-white/[.12] bg-[linear-gradient(145deg,#171919,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const control = "h-[32px] rounded-[7px] border border-white/[.12] bg-[#191a1a] px-2.5 text-[11px] text-white/80 outline-none focus:border-[#31bd91]";
const rangeDays: Record<string, number> = { "1M": 30, "3M": 90, "6M": 180, "1Y": 365 };

const colors = ["#2fc794", "#418bd4", "#a979da", "#e2ad45", "#d55b5e"];

function Metric({
  title,
  value,
  note,
  icon,
  tone,
}: {
  title: string;
  value: string;
  note: string;
  icon: "team" | "invoices" | "expenses" | "customers";
  tone: string;
}) {
  return (
    <article className={`rounded-[11px] border p-3 ${tone}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-medium">{title}</span>
        <span className="grid h-7 w-7 place-items-center rounded-full bg-white/15">
          <DashboardIcon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <strong className="mt-1 block text-[25px] leading-none">{value}</strong>
      <p className="mt-1 text-[12px] text-white/65">{note}</p>
    </article>
  );
}

function InvoiceChart({ range }: { range: string }) {
  const { transactions, invoices } = useWorkspaceFinance();
  const days = rangeDays[range] || 30;
  const collections = cashSeries(transactions, days);
  const billed = cashSeries(invoices.filter((row) => row.status !== "Draft").map((row, index) => ({ id: index, date: row.issueDate, amount: row.amount, description: row.client, category: "Invoice", method: "", kind: "Income", status: "Completed" })), days);
  const max = Math.max(1, ...collections.map((row) => row.income), ...billed.map((row) => row.income));
  const path = (rows: typeof billed) => rows.map((row, index) => (index ? "L" : "M") + (84 * index) + " " + (130 - 110 * row.income / max)).join(" ");
  const data = { invoice: path(billed), collected: path(collections), labels: billed.map((row) => row.label) };
  return (
    <section className={`${panel} p-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">
          Invoice &amp; Collection Breakdown
        </h2>
        <div className="flex rounded-lg border border-white/[.12] bg-[#191a1a] p-[2px]">
          {Object.keys(rangeDays).map((period) => (
            <button
              key={period}
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("report-chart-range", { detail: period }),
                )
              }
              className={`rounded-md px-2 py-1 text-[10px] ${range === period ? "bg-white/[.12] text-white" : "text-white/55 hover:text-white"}`}
            >
              {period}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-white/55">
        <span>
          ₹ Lakhs
          <br />₹ Lakhs
          <br />₹ Lakhs
          <br />₹ Lakhs
          <br />₹ Lakhs
        </span>
        <div className="flex flex-1 flex-col">
          <div className="mb-1 flex justify-end gap-3 text-[10px] text-white/75">
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#37b98b]" />
              Invoiced Amount
            </span>
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#9761cc]" />
              Collected Amount
            </span>
          </div>
          <svg
            key={range}
            viewBox="0 0 420 140"
            preserveAspectRatio="none"
            className="h-[128px] w-full overflow-visible"
          >
            <defs>
              <linearGradient id="invoice-fill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#39c790" stopOpacity=".45" />
                <stop offset="1" stopColor="#39c790" stopOpacity=".03" />
              </linearGradient>
              <linearGradient id="collected-fill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#a36ee0" stopOpacity=".45" />
                <stop offset="1" stopColor="#a36ee0" stopOpacity=".03" />
              </linearGradient>
            </defs>
            {[30, 55, 80, 105, 130].map((y) => (
              <line
                key={y}
                x1="0"
                x2="420"
                y1={y}
                y2={y}
                stroke="white"
                strokeOpacity=".1"
                strokeDasharray="3 3"
              />
            ))}
            <path
              d={`${data.invoice} L420 140 L0 140Z`}
              fill="url(#invoice-fill)"
              className="report-area report-area-green"
            />
            <path
              pathLength={1}
              d={data.invoice}
              fill="none"
              stroke="#43c995"
              strokeWidth="2.2"
              className="report-chart-line"
            />
            <path
              d={`${data.collected} L420 140 L0 140Z`}
              fill="url(#collected-fill)"
              className="report-area report-area-purple"
            />
            <path
              pathLength={1}
              d={data.collected}
              fill="none"
              stroke="#a477df"
              strokeWidth="2.2"
              className="report-chart-line report-chart-line-delayed"
            />
          </svg>
          <div className="flex justify-between px-1 text-[10px] text-white/55">
            {data.labels.map((label, i) => (
              <span key={`${range}-${i}`}>{label}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function DepartmentChart() {
  const team = readTeam();
  const total = new Map<string, number>();
  for (const row of team.filter((member) => member.status === "Active")) {
    const name = row.department || "Unassigned";
    total.set(name, (total.get(name) || 0) + 1);
  }
  const members = Math.max(1, [...total.values()].reduce((sum, value) => sum + value, 0));
  const departments = [...total].map(([name, value], index) => ({ name, value: Math.round(value / members * 100), color: colors[index % colors.length] }));
  return (
    <section className={`${panel} p-3`}>
      <h2 className="text-[15px] font-semibold">
        Expenses by Department &amp; Status
      </h2>
      <div className="mt-2 grid grid-cols-[minmax(135px,.8fr)_minmax(90px,.55fr)_minmax(160px,1.15fr)] items-center gap-3">
        <div
          className="report-donut relative mx-auto grid h-[130px] w-[130px] place-items-center rounded-full"
          style={{
            background: `conic-gradient(${departments.map((d, i) => `${d.color} ${departments.slice(0, i).reduce((s, x) => s + x.value, 0)}% ${departments.slice(0, i + 1).reduce((s, x) => s + x.value, 0)}%`).join(",")})`,
          }}
        >
          <div className="grid h-[74px] w-[74px] place-items-center rounded-full bg-[#151717] text-center text-[13px] leading-4">
            Total
            <br />
            Expenses
          </div>
        </div>
        <ul className="space-y-1 border-r border-white/[.1] pr-2 text-[11px]">
          {departments.map((item) => (
            <li key={item.name} className="flex items-center gap-1.5">
              <i
                className="h-2 w-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: item.color }}
              />
              {item.name}
            </li>
          ))}
        </ul>
        <div>
          <div className="mb-2 flex flex-wrap gap-x-2 text-[10px] text-white/75">
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#2eaa7c]" />
              Approved
            </span>
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#e2a432]" />
              Pending
            </span>
            <span>
              <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#d55b5e]" />
              Rejected
            </span>
          </div>
          <div className="flex h-[102px] items-end justify-around border-b border-white/[.15] px-1">
            <Bar height={78} label="Development" index={0} />
            <Bar height={53} label="Ops" index={1} />
            <Bar height={32} label="Finance" index={2} />
          </div>
        </div>
      </div>
    </section>
  );
}

function Bar({
  height,
  label,
  index,
}: {
  height: number;
  label: string;
  index: number;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-end">
      <div
        className="report-bar flex w-[24px] flex-col justify-end overflow-hidden rounded-t-[2px]"
        style={{ height, animationDelay: `${index * 110}ms` }}
      >
        <span className="h-[58%] bg-[#2eaa7c]" />
        <span className="h-[27%] bg-[#e2a432]" />
        <span className="h-[15%] bg-[#d55b5e]" />
      </div>
      <span className="mt-1 whitespace-nowrap text-[9px] text-white/55">
        {label}
      </span>
    </div>
  );
}

export default function AdminReportsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const { query: globalQuery } = useAdminShell();
  const [range, setRange] = useState("1M");
  const [dateRange, setDateRange] = useState("Last 30 Days");
  const reports = useSyncExternalStore(
    subscribeToReports,
    readReports,
    () => initialReports,
  );
  const { invoices, expenses } = useWorkspaceFinance();
  const invoiced = invoices.filter((row) => row.status !== "Draft");
  const billed = invoiced.reduce((total, invoice) => total + invoice.amount, 0);
  const collected = invoiced.reduce((total, invoice) => total + (invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0)), 0);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [filterOpen, setFilterOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const updateRange = (event: Event) =>
      setRange((event as CustomEvent<string>).detail);
    window.addEventListener("report-chart-range", updateRange);
    return () => window.removeEventListener("report-chart-range", updateRange);
  }, []);
  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2500);
  }
  const filteredReports = useMemo(() => {
    const query = `${globalQuery} ${search}`.trim().toLowerCase();
    return reports.filter(
      (report) =>
        `${report.name} ${report.category} ${report.format} ${report.status}`
          .toLowerCase()
          .includes(query) &&
        (filter === "All statuses" || report.status === filter),
    );
  }, [reports, globalQuery, search, filter]);
  function download(report: Report) {
    void downloadReport(report);
  }
  function exportRows(rows: Report[], fileName: string) {
    const csv = [
      ["Report Name", "Category", "Generated On", "Format", "Status"],
      ...rows.map((r) => [
        r.name,
        r.category,
        r.generatedOn,
        r.format,
        r.status,
      ]),
    ]
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  async function retry(report: Report) {
    if (await saveReports(readReports().map((row) => row.id === report.id ? { ...row, format: "CSV", status: "Ready", generatedOn: new Date().toISOString().slice(0, 10) } : row))) flash("Report generated.");
  }
  const tone: Record<ReportStatus, string> = {
    Ready: "border-emerald-400/25 bg-emerald-500/20 text-emerald-300",
    Processing: "border-amber-400/25 bg-amber-500/20 text-amber-300",
    Failed: "border-rose-400/25 bg-rose-500/20 text-rose-300",
    Draft: "border-violet-400/25 bg-violet-500/20 text-violet-300",
  };

  return (
    <div className="bg-[#0c0d0d] px-3 py-3 text-white sm:px-4 lg:px-[14px]">
      <div className="mb-3 flex items-center justify-between gap-3 text-[12px] text-white/55">
        <div>
          Dashboard&nbsp; / &nbsp;<span className="text-white">Reports</span>
        </div>
        <select
          aria-label="Date range"
          value={dateRange}
          onChange={(event) => setDateRange(event.target.value)}
          className={control}
        >
          {[
            "Last 7 Days",
            "Last 30 Days",
            "Last 90 Days",
            "This Year",
            "All Time",
          ].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[27px] font-bold tracking-[-.03em]">Reports</h1>
          <p className="mt-0.5 text-[14px] text-white/60">
            Generate and export operational summaries for customers, invoices,
            expenses, and team activity.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            data-workspace-button="secondary"
            onClick={() =>
              exportRows(filteredReports, "founder-os-report-list.csv")
            }
            className="h-[34px] rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
          >
            Export List
          </button>
          <button
            data-workspace-button="secondary"
            onClick={() =>
              exportRows(filteredReports, "founder-os-report-data.csv")
            }
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]"
          >
            <DashboardIcon name="receipt" className="h-4 w-4" />
            Export Data
          </button>
          <Link
            data-workspace-button="primary"
            href={`/${encodeURIComponent(orgSlug)}/admin/reports/schedule`}
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] bg-[#22b987] px-3 text-[12px] font-medium hover:bg-[#36c99b]"
          >
            <DashboardIcon name="plus" className="h-4 w-4" />
            Schedule Report
          </Link>
        </div>
      </header>
      <div className="mb-[10px] grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <Metric
          title="Operational Reports Generated"
          value={String(reports.filter((row) => row.status === "Ready").length)}
          note="Ready to export"
          icon="team"
          tone="border-[#37a980] bg-gradient-to-br from-[#12563f] to-[#164e3f] text-[#e9fff5]"
        />
        <Metric
          title="Invoice Collection Rate"
          value={(billed ? collected / billed * 100 : 0).toFixed(1) + "%"}
          note={currency(collected) + " collected"}
          icon="invoices"
          tone="border-[#447fbd] bg-gradient-to-br from-[#163c65] to-[#1c4167] text-[#edf6ff]"
        />
        <Metric
          title="Pending Expense Reviews"
          value={String(expenses.filter((row) => row.status === "Pending").length)}
          note="Awaiting a decision"
          icon="expenses"
          tone="border-[#b68a37] bg-gradient-to-br from-[#583e13] to-[#52390f] text-[#fff6db]"
        />
        <Metric
          title="Active Client Accounts"
          value={String(readCustomers().filter((row) => row.status === "Active").length)}
          note="Tracked engagement"
          icon="customers"
          tone="border-[#79529a] bg-gradient-to-br from-[#4c2855] to-[#482650] text-[#fff1ff]"
        />
      </div>
      <div className="mb-[10px] grid gap-[10px] xl:grid-cols-2">
        <InvoiceChart range={range} />
        <DepartmentChart />
      </div>
      <section className={`${panel} p-[12px]`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold">
            Saved Operational Reports
          </h2>
          <div className="flex gap-2">
            <label className="flex h-[31px] w-[210px] items-center gap-2 rounded-[7px] border border-white/[.12] bg-[#191a1a] px-2.5 text-white/55">
              <DashboardIcon name="search" className="h-3.5 w-3.5" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search"
                aria-label="Search reports"
                className="min-w-0 flex-1 bg-transparent text-[11px] outline-none"
              />
            </label>
            <div className="relative">
              <button
                data-workspace-button="secondary"
                onClick={() => setFilterOpen((open) => !open)}
                className="inline-flex h-[31px] items-center gap-1.5 rounded-[7px] border border-white/[.12] bg-[#191a1a] px-2.5 text-[11px] hover:bg-white/[.07]"
              >
                <span>▽</span>Filter⌄
              </button>
              {filterOpen && (
                <div className="absolute right-0 top-9 z-20 min-w-36 rounded-lg border border-white/15 bg-[#1a1c1c] p-1 shadow-xl">
                  {["All statuses", "Ready", "Processing", "Failed"].map(
                    (value) => (
                      <button
                        key={value}
                        onClick={() => {
                          setFilter(value);
                          setFilterOpen(false);
                        }}
                        className={`block w-full rounded px-2.5 py-2 text-left text-xs hover:bg-white/[.08] ${filter === value ? "text-emerald-300" : "text-white/75"}`}
                      >
                        {value}
                      </button>
                    ),
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="bg-white/[.075] text-white/65">
                {[
                  "Report Name",
                  "Category",
                  "Generated On ↓",
                  "Format",
                  "Status",
                  "Actions",
                ].map((label) => (
                  <th
                    key={label}
                    className={`px-2 py-[7px] font-medium ${label === "Actions" ? "text-right" : ""}`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredReports.map((report) => (
                <tr
                  key={report.id}
                  className="border-b border-white/[.1] last:border-0 hover:bg-white/[.025]"
                >
                  <td className="px-2 py-[6px]">{report.name}</td>
                  <td className="px-2 py-[6px]">{report.category}</td>
                  <td className="whitespace-nowrap px-2 py-[6px]">
                    {report.generatedOn}
                  </td>
                  <td className="px-2 py-[6px]">{report.format}</td>
                  <td className="px-2 py-[6px]">
                    <span
                      className={`rounded-full border px-2 py-[3px] text-[10px] ${tone[report.status]}`}
                    >
                      {report.status}
                      {report.status === "Processing" && " ◷"}
                    </span>
                  </td>
                  <td className="px-2 py-[6px] text-right">
                    {report.status === "Failed" ? (
                      <button
                        onClick={() => retry(report)}
                        className="text-[11px] text-white/80 hover:text-emerald-300"
                      >
                        Retry
                      </button>
                    ) : (
                      <span className="inline-flex items-center justify-end gap-2">
                        <button
                          onClick={() => download(report)}
                          disabled={report.status !== "Ready"}
                          className="inline-flex items-center gap-1 text-[11px] text-white/80 hover:text-white disabled:opacity-40"
                        >
                          <DashboardIcon
                            name="receipt"
                            className="h-3.5 w-3.5"
                          />
                          Download
                        </button>
                        <Link
                          href={`/${encodeURIComponent(orgSlug)}/admin/reports/${report.id}`}
                          className="text-[11px] text-white/80 hover:text-white"
                        >
                          View
                        </Link>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {filteredReports.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-white/50"
                  >
                    No reports match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-emerald-400/25 bg-[#173328] px-4 py-3 text-sm text-emerald-100 shadow-lg"
        >
          {notice}
        </div>
      )}
      <style jsx global>{`
        .report-chart-line {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: report-line-draw 1.15s cubic-bezier(0.22, 0.7, 0.2, 1)
            forwards;
        }
        .report-chart-line-delayed {
          animation-delay: 0.16s;
        }
        .report-area {
          transform-box: fill-box;
          transform-origin: center bottom;
          animation: report-area-rise 0.9s cubic-bezier(0.22, 0.7, 0.2, 1) both;
        }
        .report-area-purple {
          animation-delay: 0.12s;
        }
        .report-donut {
          animation: report-donut-in 0.85s cubic-bezier(0.2, 0.75, 0.25, 1) both;
        }
        .report-bar {
          transform-box: border-box;
          transform-origin: center bottom;
          animation: report-bar-rise 0.72s cubic-bezier(0.2, 0.75, 0.25, 1) both;
        }
        @keyframes report-line-draw {
          to {
            stroke-dashoffset: 0;
          }
        }
        @keyframes report-area-rise {
          from {
            transform: scaleY(0.06);
            opacity: 0;
          }
          to {
            transform: scaleY(1);
            opacity: 1;
          }
        }
        @keyframes report-donut-in {
          from {
            transform: rotate(-65deg) scale(0.84);
            opacity: 0.25;
          }
          to {
            transform: rotate(0) scale(1);
            opacity: 1;
          }
        }
        @keyframes report-bar-rise {
          from {
            transform: scaleY(0.04);
            opacity: 0.4;
          }
          to {
            transform: scaleY(1);
            opacity: 1;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .report-chart-line,
          .report-area,
          .report-donut,
          .report-bar {
            animation: none !important;
            stroke-dashoffset: 0 !important;
            transform: none !important;
            opacity: 1 !important;
          }
        }
      `}</style>
    </div>
  );
}
