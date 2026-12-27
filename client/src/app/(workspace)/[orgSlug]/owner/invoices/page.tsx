"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { initialInvoiceSummary, invoiceStorageKey, invoiceSummaryStorageKey, readInvoiceSummary, readInvoices,  saveInvoices, subscribeToInvoices } from "./invoice-store";

type InvoiceStatus = "Paid" | "Overdue" | "Pending" | "Draft";
type Invoice = {
  id: string;
  client: string;
  issueDate: string;
  dueDate: string;
  amount: number;
  status: InvoiceStatus;
};
type InvoiceSummary = {
  invoiced: number;
  paid: number;
  overdue: number;
  drafts: number;
  draftCount: number;
};

const initialInvoices: Invoice[] = [
  {
    id: "INV-1042",
    client: "TechNova Solutions",
    issueDate: "2024-01-15",
    dueDate: "2024-02-15",
    amount: 250000,
    status: "Paid",
  },
  {
    id: "INV-1041",
    client: "Digital Growth Co.",
    issueDate: "2023-12-20",
    dueDate: "2024-01-20",
    amount: 180000,
    status: "Overdue",
  },
  {
    id: "INV-1040",
    client: "Creative Minds Pvt. Ltd.",
    issueDate: "2024-01-10",
    dueDate: "2024-02-10",
    amount: 120000,
    status: "Pending",
  },
  {
    id: "INV-1039",
    client: "Apex Retail India",
    issueDate: "2024-01-18",
    dueDate: "2024-02-18",
    amount: 90000,
    status: "Draft",
  },
  {
    id: "INV-1038",
    client: "Apex Retail India",
    issueDate: "2024-01-18",
    dueDate: "2024-02-18",
    amount: 120000,
    status: "Draft",
  },
  {
    id: "INV-1037",
    client: "Creative Minds Pvt. Ltd.",
    issueDate: "2024-01-10",
    dueDate: "2024-02-10",
    amount: 120000,
    status: "Paid",
  },
  {
    id: "INV-1036",
    client: "Apex Retail India",
    issueDate: "2024-01-18",
    dueDate: "2024-02-18",
    amount: 90000,
    status: "Draft",
  },
];

const initialSummary: InvoiceSummary = {
  invoiced: 1090000,
  paid: 850000,
  overdue: 240000,
  drafts: 120000,
  draftCount: 2,
};

const formatINR = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;
const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
function sparklinePath(values: number[]) {
  if (values.length === 0) return "M2 23 L108 23";

  const points = values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const valueRange = max - min || 1;

  return points
    .map((value, index) => {
      const x = 2 + (index * 106) / (points.length - 1);
      const y = 40 - ((value - min) / valueRange) * 34;
      return `${index === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}
const statusStyles: Record<InvoiceStatus, string> = {
  Paid: "bg-[#1d5236] text-[#78d59b]",
  Overdue: "bg-[#5a2928] text-[#f28b84]",
  Pending: "bg-[#624817] text-[#f4d079]",
  Draft: "bg-[#4a4b4d] text-white/90",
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

function Sparkline({
  color,
  fill,
  path,
}: {
  color: string;
  fill: string;
  path: string;
}) {
  return (
    <svg
      viewBox="0 0 110 44"
      preserveAspectRatio="none"
      className="h-[36px] w-[92px] shrink-0 self-end"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity=".4" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        className="dashboard-chart-area"
        d={`${path} L110 44 L0 44Z`}
        fill={`url(#${fill})`}
      />
      <path
        className="dashboard-chart-line"
        pathLength={1}
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SummaryCard({
  title,
  value,
  tag,
  tagClass,
  note,
  color,
  fill,
  path,
  secondNote,
  onClick,
}: {
  title: string;
  value: string;
  tag: string;
  tagClass: string;
  note: string;
  color: string;
  fill: string;
  path: string;
  secondNote?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Filter invoices by ${title}`}
      aria-controls="invoice-list"
      className="group flex min-h-[102px] w-full items-center justify-between gap-2 rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[12px] py-[10px] text-left shadow-[0_5px_18px_rgba(0,0,0,0.16)] transition hover:-translate-y-0.5 hover:border-white/[0.2] hover:bg-[linear-gradient(145deg,#222424,#191a1a)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="whitespace-nowrap text-[12px] font-medium">{title}</h2>
          <span
            className={`rounded-full px-[7px] py-[3px] text-[10px] ${tagClass}`}
          >
            {tag}
          </span>
        </div>
        <p className="mt-[6px] whitespace-nowrap text-[22px] font-bold leading-6 tracking-[-0.03em]">
          {value}
        </p>
        <p className="mt-[4px] whitespace-nowrap text-[11px] text-white/65">
          {note}
        </p>
        {secondNote && (
          <p className="mt-[3px] whitespace-nowrap text-[10px] text-white/55">
            {secondNote}
          </p>
        )}
      </div>
      <Sparkline key={path} color={color} fill={fill} path={path} />
    </button>
  );
}

function InvoiceIconButton({
  label,
  onClick,
  href,
  children,
}: {
  label: string;
  onClick?: () => void;
  href?: string;
  children: React.ReactNode;
}) {
  const className = "flex h-[31px] w-[36px] items-center justify-center rounded-[7px] border border-white/[0.12] text-[15px] text-white/65 transition hover:border-white/25 hover:bg-white/[0.06] hover:text-white";
  return href ? (
    <Link href={href} aria-label={label} title={label} className={className}>
      {children}
    </Link>
  ) : (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={className}>
      {children}
    </button>
  );
}

export default function OwnerInvoicesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const invoiceBase = `/${encodeURIComponent(orgSlug)}/owner/invoices`;
  const invoices = useSyncExternalStore(subscribeToInvoices, () => readInvoices(initialInvoices), () => initialInvoices);
  const summary = useSyncExternalStore(subscribeToInvoices, () => readInvoiceSummary(initialInvoiceSummary), () => initialSummary);
  const recentInvoices = invoices.slice(0, 6).reverse();
  const totalInvoicePath = sparklinePath(
    recentInvoices.map((invoice) => invoice.amount),
  );
  const statusInvoicePath = (status: InvoiceStatus) =>
    sparklinePath(
      recentInvoices.map((invoice) =>
        invoice.status === status ? invoice.amount : 0,
      ),
    );
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [clientFilter, setClientFilter] = useState("All clients");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dueFilter, setDueFilter] = useState("Any Due Date");
  const [deleteInvoice, setDeleteInvoice] = useState<Invoice | null>(null);

const visibleInvoices = useMemo(
    () =>
      invoices.filter((invoice) => {
        const query = `${search} ${tableSearch}`.trim().toLowerCase();
        const matchesSearch =
          !query ||
          `${invoice.id} ${invoice.client} ${invoice.status}`
            .toLowerCase()
            .includes(query);
        const matchesTab =
          tab === "All" ||
          (tab === "Paid" && invoice.status === "Paid") ||
          (tab === "Overdue" && invoice.status === "Overdue") ||
          (tab === "Pending" && invoice.status === "Pending") ||
          (tab === "Drafts" && invoice.status === "Draft");
        const matchesDue =
          dueFilter === "Any Due Date" ||
          (dueFilter === "Overdue"
            ? invoice.status === "Overdue"
            : dueFilter === "Due this month"
              ? invoice.dueDate.slice(0, 7) ===
                new Date().toISOString().slice(0, 7)
              : dueFilter === "Due in 7 days"
                ? (() => {
                    const days =
                      (new Date(`${invoice.dueDate}T00:00:00`).getTime() -
                        new Date().setHours(0, 0, 0, 0)) /
                      86400000;
                    return days >= 0 && days <= 7;
                  })()
                : true);
        return (
          matchesSearch &&
          matchesTab &&
          matchesDue &&
          (clientFilter === "All clients" || invoice.client === clientFilter) &&
          (statusFilter === "All statuses" || invoice.status === statusFilter)
        );
      }),
    [invoices, search, tableSearch, tab, dueFilter, clientFilter, statusFilter],
  );

  function contribution(invoice: Invoice, key: "paid" | "overdue" | "drafts") {
    if (key === "paid") return invoice.status === "Paid" ? invoice.amount : 0;
    if (key === "overdue")
      return invoice.status === "Overdue" ? invoice.amount : 0;
    return invoice.status === "Draft" ? invoice.amount : 0;
  }

  function filterByMetric(nextTab: string, nextStatus = "All statuses") {
    setTab(nextTab);
    setStatusFilter(nextStatus);
    setClientFilter("All clients");
    setDueFilter("Any Due Date");
    setSearch("");
    setTableSearch("");
    window.requestAnimationFrame(() => {
      document.getElementById("invoice-list")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  async function confirmDelete() {
    if (!deleteInvoice) return;
    const invoice = deleteInvoice;
    if (!(await saveInvoices(invoices.filter((item) => item.id !== invoice.id)))) return;

    setDeleteInvoice(null);
  }

  function downloadInvoice(invoice: Invoice) {
    const text = `Invoice #${invoice.id}\nClient: ${invoice.client}\nIssue date: ${formatDate(invoice.issueDate)}\nDue date: ${formatDate(invoice.dueDate)}\nAmount: ${formatINR(invoice.amount)}\nStatus: ${invoice.status}`;
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${invoice.id}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const rows = [
      [
        "Invoice ID",
        "Client",
        "Issue Date",
        "Due Date",
        "Amount INR",
        "Status",
      ],
      ...visibleInvoices.map((invoice) => [
        invoice.id,
        invoice.client,
        invoice.issueDate,
        invoice.dueDate,
        String(invoice.amount),
        invoice.status,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "founder-os-invoices.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const filterClass =
    "h-[36px] appearance-none shrink-0 rounded-[8px] border border-white/[0.12] bg-[#191a1a] py-0 pl-[10px] pr-[34px] text-[12px] text-white/70 outline-none transition focus:border-[#31bd79] focus:ring-2 focus:ring-[#20b987]/15";
  const actionButtons = (
    <>
      <button
        type="button"
        onClick={exportCsv}
        className="h-[34px] rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[12px] text-[12px] hover:bg-white/[0.06]"
      >
        ⇩ Export CSV
      </button>
      <Link
        href={`${invoiceBase}/create`}
        className="inline-flex h-[34px] items-center gap-1 rounded-[7px] bg-[#20ad6b] px-[12px] text-[12px] font-medium transition-colors hover:bg-[#28c67b]"
      >
        ＋ Create Invoice
      </Link>
    </>
  );

  return (
    <OwnerWorkspacePage
      activePage="Invoices"
      title="Invoices"
      description="Create, track, and manage customer invoices and overdue payments."
      searchValue={search}
      onSearchChange={setSearch}
      actions={actionButtons}
    >
      <div className="grid gap-[10px] sm:grid-cols-2 2xl:grid-cols-4">
        <SummaryCard
          title="Total Invoiced"
          value={formatINR(summary.invoiced)}
          tag="+10.5%"
          tagClass="bg-[#173e2a] text-[#64ce8a]"
          note="vs last month"
          color="#56d293"
          fill="invoice-total"
          path={totalInvoicePath}
          onClick={() => filterByMetric("All")}
        />
        <SummaryCard
          title="Paid Invoices"
          value={formatINR(summary.paid)}
          tag="+12.5%"
          tagClass="bg-[#173e2a] text-[#64ce8a]"
          note="vs last month"
          color="#56d293"
          fill="invoice-paid"
          path={statusInvoicePath("Paid")}
          onClick={() => filterByMetric("Paid", "Paid")}
        />
        <SummaryCard
          title="Overdue Amount"
          value={formatINR(summary.overdue)}
          tag="Red/Amber"
          tagClass="bg-[#5a2928] text-[#f28b84]"
          note="3 invoices overdue ⓘ"
          secondNote="Based on average delay"
          color="#e9ad4d"
          fill="invoice-overdue"
          path={statusInvoicePath("Overdue")}
          onClick={() => filterByMetric("Overdue", "Overdue")}
        />
        <SummaryCard
          title="Pending Drafts"
          value={formatINR(summary.drafts)}
          tag={`${summary.draftCount} drafts`}
          tagClass="bg-[#20436a] text-[#8fc9f2]"
          note={`${summary.draftCount} drafts`}
          color="#579be0"
          fill="invoice-drafts"
          path={statusInvoicePath("Draft")}
          onClick={() => filterByMetric("Drafts", "Draft")}
        />
      </div>

      <section id="invoice-list" className="mt-[10px] rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1b1c1c,#171818)] p-[12px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
        <div className="mb-[16px] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap rounded-[8px] border border-white/[0.12] bg-[#191a1a] p-[2px]">
            {["All", "Paid", "Overdue", "Pending", "Drafts"].map((item) => (
              <button
                type="button"
                key={item}
                onClick={() => setTab(item)}
                className={`rounded-[6px] px-[11px] py-[6px] text-[12px] ${tab === item ? "bg-[#303131] text-white underline underline-offset-[6px]" : "text-white/65 hover:text-white"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-[36px] w-[220px] items-center gap-2 rounded-[8px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-white/55">
              <span aria-hidden="true">⌕</span>
              <input
                value={tableSearch}
                onChange={(event) => setTableSearch(event.target.value)}
                placeholder="Search invoices..."
                aria-label="Search invoices"
                className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45"
              />
            </label>
            <div className="relative">
              <select
                aria-label="Filter by client"
                value={clientFilter}
                onChange={(event) => setClientFilter(event.target.value)}
                className={filterClass}
              >
                {[
                  "All clients",
                  ...new Set(invoices.map((invoice) => invoice.client)),
                ].map((client) => (
                  <option key={client}>{client}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={filterClass}
              >
                {["All statuses", "Paid", "Overdue", "Pending", "Draft"].map(
                  (item) => (
                    <option key={item}>{item}</option>
                  ),
                )}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Filter by due date"
                value={dueFilter}
                onChange={(event) => setDueFilter(event.target.value)}
                className={filterClass}
              >
                {[
                  "Any Due Date",
                  "Overdue",
                  "Due this month",
                  "Due in 7 days",
                ].map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-white/[0.07] text-white/65">
                <th className="px-[11px] py-[10px] font-medium">Invoice ID</th>
                <th className="px-[11px] py-[10px] font-medium">Client Name</th>
                <th className="px-[11px] py-[10px] font-medium">Issue Date</th>
                <th className="px-[11px] py-[10px] font-medium">Due Date</th>
                <th className="px-[11px] py-[10px] font-medium">Amount</th>
                <th className="px-[11px] py-[10px] font-medium">Status</th>
                <th className="px-[11px] py-[10px] text-center font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleInvoices.map((invoice) => (
                <tr
                  key={invoice.id}
                  className="transactions-row border-b border-white/[0.1] last:border-b-0 hover:bg-white/[0.025]"
                >
                  <td className="whitespace-nowrap px-[11px] py-[10px] text-white/85">
                    #{invoice.id}
                  </td>
                  <td className="px-[11px] py-[10px]">{invoice.client}</td>
                  <td className="whitespace-nowrap px-[11px] py-[10px]">
                    {formatDate(invoice.issueDate)}
                  </td>
                  <td className="whitespace-nowrap px-[11px] py-[10px]">
                    {formatDate(invoice.dueDate)}
                  </td>
                  <td className="whitespace-nowrap px-[11px] py-[10px]">
                    {formatINR(invoice.amount)}
                  </td>
                  <td className="px-[11px] py-[10px]">
                    <span
                      className={`inline-flex rounded-full px-[10px] py-[4px] ${statusStyles[invoice.status]}`}
                    >
                      {invoice.status}
                    </span>
                  </td>
                  <td className="px-[11px] py-[8px]">
                    <div className="flex justify-center gap-[7px]">
                      <InvoiceIconButton
                        label={`Edit ${invoice.id}`}
                        href={`${invoiceBase}/${invoice.id}/edit`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-[15px] w-[15px]"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
                          <path d="M13 20h7" />
                        </svg>
                      </InvoiceIconButton>
                      <InvoiceIconButton
                        label={`View ${invoice.id}`}
                        href={`${invoiceBase}/${invoice.id}`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-[16px] w-[16px]"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
                          <circle cx="12" cy="12" r="2.4" />
                        </svg>
                      </InvoiceIconButton>
                      <InvoiceIconButton
                        label={`Download ${invoice.id}`}
                        onClick={() => downloadInvoice(invoice)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-[16px] w-[16px]"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3" />
                        </svg>
                      </InvoiceIconButton>
                      <InvoiceIconButton
                        label={`Delete ${invoice.id}`}
                        onClick={() => setDeleteInvoice(invoice)}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-[16px] w-[16px]"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" />
                        </svg>
                      </InvoiceIconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleInvoices.length === 0 && (
            <div className="py-12 text-center text-sm text-white/55">
              No invoices match these filters.
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px] text-white/55">
          <span>
            Showing {visibleInvoices.length} of {invoices.length} invoices
          </span>
          <span>Amounts in INR</span>
        </div>
      </section>

      {deleteInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-invoice-title"
            className="w-full max-w-[390px] rounded-xl border border-white/10 bg-[#1b1c1c] p-5 shadow-2xl"
          >
            <h2 id="delete-invoice-title" className="text-lg font-semibold">
              Delete invoice?
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Delete invoice #{deleteInvoice.id} for {deleteInvoice.client}?
              This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteInvoice(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-[#a83c37] px-4 py-2 text-sm font-medium hover:bg-[#c84740]"
              >
                Delete invoice
              </button>
            </div>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}
