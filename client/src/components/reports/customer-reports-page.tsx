"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { MetricSparkline, type MetricPoint } from "@/components/ui/metric-sparkline";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { readResource } from "@/lib/workspace-state";
import { readTransactions } from "@/app/(workspace)/[orgSlug]/owner/transactions/transaction-store";
import {
  readCustomers,
  saveCustomers,
  subscribeToCustomers,
  type StoredCustomer,
} from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";
import { getCustomerReport, reportRanges, type InvoicePaymentDates, type ReportRange } from "./customer-report-metrics";

const emptyRows: never[] = [];
const emptyDates: InvoicePaymentDates = {};
const paymentDates = () => readResource("invoiceDetails", emptyDates);
type ReportMetrics = ReturnType<typeof getCustomerReport>;
const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const money = (amount: number) => "₹" + rupees.format(amount);
const days = (value: number) => {
  const rounded = Math.round(value);
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
};
const panel =
  "rounded-[11px] border border-white/[0.12] bg-[linear-gradient(145deg,#1a1c1e,#141617)] shadow-[0_6px_20px_rgba(0,0,0,.2)]";
const tones: Record<string, string> = {
  Active: "bg-[#165840] text-[#8de2b2]",
  Overdue: "bg-[#65282a] text-[#ff8c83]",
  Pending: "bg-[#664b16] text-[#f7c46b]",
  Inactive: "bg-[#454649] text-white/80",
};
function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="pointer-events-none absolute right-[10px] top-1/2 h-4 w-4 -translate-y-1/2 text-white/65"
      fill="none"
    >
      <path
        d="m4 6 4 4 4-4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}
function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-[14px] w-[14px] shrink-0"
      fill="none"
    >
      <path
        d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3.5 10.5v2h9v-2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.3"
      />
    </svg>
  );
}
function Stat({
  title,
  value,
  note,
  tag,
  color,
  points,
  chartDescription,
  formatValue,
}: {
  title: string;
  value: string;
  note: string;
  tag: string;
  color: string;
  points: MetricPoint[];
  chartDescription: string;
  formatValue?: (value: number) => string;
}) {
  return (
    <article
      className={
        panel +
        " flex min-h-[112px] items-center justify-between gap-2 px-3 py-3 sm:px-4"
      }
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[12px] font-medium">{title}</h2>
          <span
            className="rounded-full bg-white/[0.08] px-2 py-1 text-[10px]"
            style={{ color }}
          >
            {tag}
          </span>
        </div>
        <p className="mt-1.5 whitespace-nowrap text-[22px] font-bold leading-6">
          {value}
        </p>
        <p className="mt-1 text-[11px] text-white/60">{note}</p>
      </div>
      <MetricSparkline points={points} description={chartDescription} formatValue={formatValue} color={color} animationPrefix="report" />
    </article>
  );
}
function Trend({ periods }: { periods: ReportMetrics["periods"] }) {
  const revenueGradient = useId();
  const collectionsGradient = useId();
  const peak = Math.max(0, ...periods.map(({ revenue, collected }) => Math.max(revenue, collected)));
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, peak / 3)));
  const step = Math.max(1, Math.ceil(peak / (3 * magnitude))) * magnitude;
  function trendPath(metric: "revenue" | "collected") {
    const path = periods.map((period, index) => {
      const x = (index * 700) / Math.max(1, periods.length - 1);
      const y = 115 - 105 * period[metric] / (step * 3);
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    }).join(" ");
    return periods.length === 1 ? `${path} L700 ${115 - 105 * periods[0][metric] / (step * 3)}` : path;
  }
  const rev = trendPath("revenue");
  const paid = trendPath("collected");
  const chartSummary = periods.map((period) => `${period.label}: ${money(period.revenue)} billed, ${money(period.collected)} collected`).join(". ");
  return (
    <section className={panel + " min-h-[205px] p-3 sm:p-4"}>
      <h2 className="mb-2 text-base font-semibold sm:text-lg">
        Customer Revenue &amp; Collection Trends
      </h2>
      <div className="flex h-[130px] gap-2">
        <div className="flex flex-col justify-between pb-1 text-[10px] text-white/65 sm:text-xs">
          {[3, 2, 1, 0].map((index) => <span key={index}>{money(index * step)}</span>)}
        </div>
        <svg
          viewBox="0 0 700 120"
          preserveAspectRatio="none"
          className="h-full min-w-0 flex-1"
          role="img"
          aria-label={`Revenue by invoice issue date and collections by payment date. ${chartSummary}`}
        >
          <title>{chartSummary}</title>
          <defs>
            <linearGradient id={revenueGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#32d49c" stopOpacity=".65" />
              <stop offset="1" stopColor="#32d49c" stopOpacity=".02" />
            </linearGradient>
            <linearGradient id={collectionsGradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9564f7" stopOpacity=".5" />
              <stop offset="1" stopColor="#9564f7" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[10, 45, 80, 115].map((y) => (
            <line
              key={y}
              x1="0"
              x2="700"
              y1={y}
              y2={y}
              stroke="rgba(255,255,255,.12)"
              strokeDasharray="3 4"
            />
          ))}
          <path
            d={rev + " L700 115 L0 115Z"}
            fill={`url(#${revenueGradient})`}
            className="report-fill"
          />
          <path
            d={paid + " L700 115 L0 115Z"}
            fill={`url(#${collectionsGradient})`}
            className="report-fill"
          />
          <path
            d={rev}
            fill="none"
            stroke="#48d5a2"
            strokeWidth="3"
            pathLength="1"
            className="report-line"
          />
          <path
            d={paid}
            fill="none"
            stroke="#a576ff"
            strokeWidth="3"
            pathLength="1"
            className="report-line"
            style={{ animationDelay: "150ms" }}
          />
        </svg>
      </div>
      <div className="ml-12 mt-1 flex flex-wrap justify-between gap-x-1 text-[10px] text-white/65 sm:text-xs">
        {periods.map(({ to, label }) => (
          <span key={to}>{label}</span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-white/65">
        <span className="text-emerald-300">● Revenue by invoice date</span>
        <span className="text-violet-300">● Collections by payment date</span>
        {peak === 0 && <span>No billing or collections in this period.</span>}
      </div>
    </section>
  );
}
function Aging({ groups }: { groups: ReportMetrics["aging"] }) {
  const total = groups.reduce((amount, group) => amount + group.amount, 0);
  return (
    <section className={panel + " min-h-[205px] p-3 sm:p-4"}>
      <h2 className="mb-5 text-base font-semibold sm:text-lg">
        Receivables Aging Breakdown
      </h2>
      <div className="flex h-[60px] items-stretch overflow-hidden rounded-sm bg-white/5" role="img" aria-label={groups.map(({ label, amount }) => `${label}: ${money(amount)}`).join(", ")}>
        {groups.filter(({ amount }) => amount > 0).map(({ label, amount, color }) => (
          <div
            key={label}
            title={label + ": " + money(amount)}
            className="report-aging h-full"
            style={{
              width: (amount / total) * 100 + "%",
              backgroundColor: color,
            }}
          />
        ))}
        {total === 0 && <span className="self-center px-3 text-xs text-white/60">No outstanding receivables in this period.</span>}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4 sm:text-xs">
        {groups.map(({ label, color, amount }) => (
          <div key={label} className="flex gap-2">
            <span
              className="mt-1 h-3.5 w-3.5 shrink-0 rounded-sm"
              style={{ backgroundColor: color }}
            />
            <span>
              {label}
              <br />
              <span className="text-white/65">{money(amount)}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
function Act({
  label,
  href,
  onClick,
  children,
}: {
  label: string;
  href?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const cls =
    "grid h-8 w-8 place-items-center rounded-md border border-white/[0.1] text-white/60 transition hover:bg-white/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]";
  return href ? (
    <Link aria-label={label} title={label} href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cls}
    >
      {children}
    </button>
  );
}
export default function CustomerReportsPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    base = "/" + encodeURIComponent(orgSlug) + "/owner";
  const customers = useSyncExternalStore(subscribeToCustomers, readCustomers, () => emptyRows);
  const transactions = useSyncExternalStore(subscribeToCustomers, readTransactions, () => emptyRows);
  const invoiceDetails = useSyncExternalStore(subscribeToCustomers, paymentDates, () => emptyDates);
  const [range, setRange] = useState<ReportRange>("Last 30 Days");
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<StoredCustomer | null>(null);
  const today = useReportingDate();
  const report = useMemo(
    () => getCustomerReport(customers, transactions, invoiceDetails, range, today),
    [customers, transactions, invoiceDetails, range, today],
  );
  const { revenue, periods } = report;
  const rows = useMemo(
    () => report.rows
      .filter((customer) => customer.status !== "Inactive" || customer.totalBilled > 0)
      .filter((customer) => (customer.company + " " + customer.contact).toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => b.totalBilled - a.totalBilled),
    [report.rows, query],
  );
  function exportCsv(items = rows, name = "founder-os-customer-report.csv") {
    const data = [
        [
          "Customer Name",
          "Total Revenue",
          "Paid Amount",
          "Outstanding",
          "Share %",
          "Payment Status",
        ],
        ...items.map((c) => [
          c.company,
          String(c.totalBilled),
          String(Math.max(0, c.totalBilled - c.outstanding)),
          String(c.outstanding),
          Math.round(revenue > 0 ? (c.totalBilled / revenue) * 100 : 0) + "%",
          c.status,
        ]),
      ],
      csv = data
        .map((row) =>
          row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(","),
        )
        .join("\r\n"),
      url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }
  async function remove() {
    if (!deleting) return;
    if (!(await saveCustomers(customers.filter((c) => c.id !== deleting.id)))) return;

    setDeleting(null);
  }
  const actions = (
    <>
      <div className="relative">
        <select
          aria-label="Report date range"
          value={range}
          onChange={(e) => setRange(e.target.value as ReportRange)}
          className="h-9 appearance-none rounded-lg border border-white/[0.13] bg-[#191a1b] py-0 pl-3 pr-9 text-xs text-white/85 outline-none focus:border-[#31bd91] focus:ring-2 focus:ring-[#31bd91]/15"
        >
          {reportRanges.map((option) => <option key={option}>{option}</option>)}
        </select>
        <SelectChevron />
      </div>
      <button
        type="button"
        onClick={() => exportCsv()}
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-[#168964] px-3 text-xs font-medium hover:bg-[#1da879] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <DownloadIcon />
        Export Report
      </button>
    </>
  );
  return (
    <OwnerWorkspacePage
      activePage="Reports"
      title="Customer Reports"
      description="Analyze customer revenue contribution, payment behavior, and receivables aging."
      breadcrumbExtra="Customer Reports"
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[16px] lg:py-[7px]"
    >
      <style jsx global>
        {
          ".report-line{stroke-dasharray:1;stroke-dashoffset:1;animation:rep-draw 1.3s ease both}.report-fill{transform-origin:bottom;animation:rep-rise .85s ease-out both}.report-aging{transform-origin:left;animation:rep-rise .8s ease-out both}@keyframes rep-draw{to{stroke-dashoffset:0}}@keyframes rep-rise{from{transform:scaleY(.15);opacity:.2}to{transform:scaleY(1);opacity:1}}@media(prefers-reduced-motion:reduce){.report-line,.report-fill,.report-aging{animation:none!important;stroke-dashoffset:0!important}}"
        }
      </style>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Stat
          title="Total Active Customers"
          value={report.active.toLocaleString("en-IN")}
          note={`${report.newActive} joined in this period`}
          tag="Active"
          color="#43c989"
          points={periods.map(({ label, active }) => ({ label, value: active }))}
          chartDescription="Currently active customers by join date"
        />
        <Stat
          title="Customer Revenue"
          value={money(revenue)}
          note={`${report.billedInvoices} ${report.billedInvoices === 1 ? "invoice" : "invoices"} in this period`}
          tag="Billed"
          color="#57ca91"
          points={periods.map(({ label, revenue }) => ({ label, value: revenue }))}
          chartDescription="Revenue by invoice issue date"
          formatValue={money}
        />
        <Stat
          title="Outstanding Receivables"
          value={money(report.outstanding)}
          note={`${report.overdueInvoices} overdue ${report.overdueInvoices === 1 ? "invoice" : "invoices"}`}
          tag={report.overdueInvoices > 0 ? "Past due" : "Outstanding"}
          color="#f4ae43"
          points={periods.map(({ label, outstanding }) => ({ label, value: outstanding }))}
          chartDescription="Current unpaid balance by invoice issue date"
          formatValue={money}
        />
        <Stat
          title="Avg. Payment Cycle"
          value={report.averagePaymentDays === null ? "—" : days(report.averagePaymentDays)}
          note={report.paidInvoices > 0 ? `${report.paidInvoices} ${report.paidInvoices === 1 ? "invoice" : "invoices"} settled in this period` : "No dated settlements in this period"}
          tag="Paid"
          color="#5d9fe8"
          points={periods.map(({ label, paymentDays, paidInvoices }) => ({ label, value: paidInvoices ? paymentDays / paidInvoices : null }))}
          chartDescription="Average days to settle fully paid invoices by settlement date"
          formatValue={days}
        />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Trend periods={periods} />
        <Aging groups={report.aging} />
      </div>
      <section className={panel + " mt-3 overflow-hidden p-3 sm:p-4"}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold sm:text-lg">
            Customer Performance Breakdown
          </h2>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customers..."
            aria-label="Search report customers"
            className="h-8 w-full max-w-[220px] rounded-md border border-white/[0.13] bg-[#191a1b] px-3 text-xs"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-white/[0.055] text-white/60">
                {[
                  "Customer Name",
                  "Total Revenue",
                  "Paid Amount",
                  "Outstanding",
                  "Share %",
                  "Payment Status",
                  "Actions",
                ].map((x) => (
                  <th key={x} className="px-3 py-2 font-medium">
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-white/[0.1] last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="px-3 py-2.5 font-medium">{c.company}</td>
                  <td className="px-3 py-2.5">{money(c.totalBilled)}</td>
                  <td className="px-3 py-2.5">
                    {money(Math.max(0, c.totalBilled - c.outstanding))}
                  </td>
                  <td className="px-3 py-2.5">{money(c.outstanding)}</td>
                  <td className="px-3 py-2.5">
                    {Math.round(revenue > 0 ? (c.totalBilled / revenue) * 100 : 0)}%
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={
                        "whitespace-nowrap rounded-full px-2.5 py-1 " +
                        tones[c.status]
                      }
                    >
                      {c.status === "Active" ? "Good Standing" : c.status}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <Act
                        label="Edit customer"
                        href={
                          base +
                          "/customers/" +
                          encodeURIComponent(c.id) +
                          "/edit"
                        }
                      >
                        <Edit />
                      </Act>
                      <Act
                        label="View customer"
                        href={base + "/customers/" + encodeURIComponent(c.id)}
                      >
                        <Eye />
                      </Act>
                      <Act
                        label="Export customer report"
                        onClick={() => exportCsv([c], c.id + "-report.csv")}
                      >
                        <Down />
                      </Act>
                      <Act
                        label="Delete customer"
                        onClick={() => setDeleting(c)}
                      >
                        <Trash />
                      </Act>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && (
          <p className="py-10 text-center text-sm text-white/55">
            No customer records match this report.
          </p>
        )}
      </section>
      {deleting && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1b1d1f] p-5 shadow-2xl"
          >
            <h2 className="text-lg font-semibold">Delete customer?</h2>
            <p className="mt-2 text-sm text-white/65">
              Delete {deleting.company} from the workspace customer list?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDeleting(null)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={remove}
                className="rounded-lg bg-[#a43c38] px-3 py-2 text-sm"
              >
                Delete Customer
              </button>
            </div>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}
function Edit() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="m12 4 4 4M3.5 16.5l3.8-.8L16 7a1.7 1.7 0 0 0-2.4-2.4l-8.7 8.7-.9 3.2Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}
function Eye() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M1.8 10s2.8-5.4 8.2-5.4 8.2 5.4 8.2 5.4-2.8 5.4-8.2 5.4S1.8 10 1.8 10Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}
function Down() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M10 2v11m0 0 4-4m-4 4L6 9M3 14v3h14v-3"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}
function Trash() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4">
      <path
        d="M3 5h14M7 5V3h6v2m-8 0 1 12h8l1-12"
        stroke="#e87572"
        strokeWidth="1.4"
      />
    </svg>
  );
}
