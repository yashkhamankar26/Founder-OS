"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { MetricSparkline, type MetricPoint } from "@/components/ui/metric-sparkline";
import { useReportingDate } from "@/hooks/use-reporting-date";
import { getCustomerMetrics } from "./customer-metrics";
import {
  readCustomers,
  saveCustomers,
  subscribeToCustomers,
  type CustomerStatus,
  type StoredCustomer,
} from "./customer-store";

const emptyCustomers: StoredCustomer[] = [];
const money = (amount: number) =>
  `₹${Math.round(amount).toLocaleString("en-IN")}`;
const statusStyles: Record<CustomerStatus, string> = {
  Active: "bg-[#165840] text-[#a9f2d3]",
  Overdue: "bg-[#65282a] text-[#ffaaa0]",
  Pending: "bg-[#664b16] text-[#ffe08e]",
  Inactive: "bg-[#454649] text-white/85",
};
const inputClass =
  "mt-1.5 h-10 w-full rounded-lg border border-white/[0.12] bg-[#171819] px-3 text-sm text-white outline-none focus:border-[#31bd91]";
const selectFieldClass =
  "h-10 w-full appearance-none rounded-lg border border-white/[0.12] bg-[#171819] py-0 pl-3 pr-9 text-sm text-white outline-none focus:border-[#31bd91]";

function CloseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none">
      <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px] shrink-0" fill="none">
      <path d="M8 2.5v7m0 0 2.5-2.5M8 9.5 5.5 7M3.5 10.5v2h9v-2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px] shrink-0" fill="none">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-[14px] w-[14px] shrink-0" fill="none">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="m10.5 10.5 3 3" stroke="currentColor" strokeLinecap="round" strokeWidth="1.3" />
    </svg>
  );
}

function SelectChevron() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-[10px] top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" fill="none">
      <path d="m4 6 4 4 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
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
  points,
  chartDescription,
  formatValue = (value) => value.toLocaleString("en-IN"),
  index,
}: {
  title: string;
  value: string;
  tag: string;
  tagClass: string;
  note: string;
  color: string;
  points: MetricPoint[];
  chartDescription: string;
  formatValue?: (value: number) => string;
  index: number;
}) {
  return (
    <article className="flex min-h-[112px] items-center justify-between gap-2 rounded-[11px] border border-white/[0.12] bg-[linear-gradient(145deg,#1a1c1e,#141617)] px-4 py-3 shadow-[0_5px_18px_rgba(0,0,0,0.18)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <h2 className="text-[12px] font-medium">{title}</h2>
          <span
            className={`rounded-full px-[8px] py-[3px] text-[10px] ${tagClass}`}
          >
            {tag}
          </span>
        </div>
        <p className="mt-[7px] whitespace-nowrap text-[23px] font-bold leading-6 tracking-[-0.03em]">
          {value}
        </p>
        <p className="mt-1 truncate text-[11px] text-white/65" title={note}>
          {note}
        </p>
      </div>
      <MetricSparkline color={color} points={points} description={chartDescription} formatValue={formatValue}
        className="h-[38px] w-[70px] shrink-0 self-end" animationPrefix="customer-chart" delay={index * 120} />
    </article>
  );
}

function CustomerForm({
  customer,
  onClose,
  onSave,
}: {
  customer?: StoredCustomer;
  onClose: () => void;
  onSave: (value: Omit<StoredCustomer, "id">, id?: string) => void;
}) {
  const [company, setCompany] = useState(customer?.company ?? "");
  const [contact, setContact] = useState(customer?.contact ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [city, setCity] = useState(customer?.city ?? "");
  const [billed, setBilled] = useState(String(customer?.totalBilled ?? ""));
  const [outstanding, setOutstanding] = useState(
    String(customer?.outstanding ?? "0"),
  );
  const [paidInvoices, setPaidInvoices] = useState(
    String(customer?.paidInvoices ?? "0"),
  );
  const [overdueInvoices, setOverdueInvoices] = useState(
    String(customer?.overdueInvoices ?? "0"),
  );
  const [status, setStatus] = useState<CustomerStatus>(
    customer?.status ?? "Active",
  );
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const totalBilled = Number(billed);
    if (
      !company.trim() ||
      !contact.trim() ||
      !email.trim() ||
      !Number.isFinite(totalBilled) ||
      totalBilled < 0
    ) {
      setError("Enter a company, contact, valid email, and billed amount.");
      return;
    }
    onSave(
      {
        company: company.trim(),
        contact: contact.trim(),
        email: email.trim(),
        city: city.trim(),
        totalBilled: Math.round(totalBilled),
        outstanding: Math.max(0, Number(outstanding) || 0),
        paidInvoices: Math.max(0, Number(paidInvoices) || 0),
        overdueInvoices: Math.max(0, Number(overdueInvoices) || 0),
        status,
        notes: notes.trim(),
      },
      customer?.id,
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="my-auto w-full max-w-[650px] rounded-xl border border-white/10 bg-[#1b1d1f] p-5 shadow-2xl sm:p-6"
      >
        <header className="flex items-start justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-semibold">
              {customer ? `Edit ${customer.company}` : "Add Customer"}
            </h2>
            <p className="mt-1 text-xs text-white/55">
              Save customer contacts and billing details.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close form"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
          >
            <CloseIcon />
          </button>
        </header>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium text-white/70">
            Customer / Company
            <input
              required
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              placeholder="Company name"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Primary Contact
            <input
              required
              value={contact}
              onChange={(event) => setContact(event.target.value)}
              placeholder="Contact name"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="contact@company.com"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            City / Country
            <input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              placeholder="City, Country"
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Total Billed (INR)
            <input
              type="number"
              min="0"
              value={billed}
              onChange={(event) => setBilled(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Outstanding (INR)
            <input
              type="number"
              min="0"
              value={outstanding}
              onChange={(event) => setOutstanding(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Paid invoices
            <input
              type="number"
              min="0"
              value={paidInvoices}
              onChange={(event) => setPaidInvoices(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Overdue invoices
            <input
              type="number"
              min="0"
              value={overdueInvoices}
              onChange={(event) => setOverdueInvoices(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="text-xs font-medium text-white/70">
            Account status
            <div className="relative mt-1.5">
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as CustomerStatus)
                }
                className={selectFieldClass}
              >
                <option>Active</option>
                <option>Overdue</option>
                <option>Pending</option>
                <option>Inactive</option>
              </select>
              <SelectChevron />
            </div>
          </label>
          <label className="text-xs font-medium text-white/70 sm:col-span-2">
            Notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#171819] px-3 py-2 text-sm text-white outline-none focus:border-[#31bd91]"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-red-300">
            {error}
          </p>
        )}
        <footer className="mt-5 flex justify-end gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-sm text-white/70 hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#22b987] px-4 py-2 text-sm font-medium hover:bg-[#32cca0]"
          >
            {customer ? "Save Changes" : "Add Customer"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function IconButton({
  label,
  children,
  onClick,
  href,
}: {
  label: string;
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
}) {
  const className =
    "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[6px] text-white/65 transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]";
  if (href)
    return (
      <Link href={href} aria-label={label} title={label} className={className}>
        {children}
      </Link>
    );
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={className}
    >
      {children}
    </button>
  );
}

export default function OwnerCustomersPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const customerBase = `/${encodeURIComponent(orgSlug)}/owner/customers`;
  const customers = useSyncExternalStore(
    subscribeToCustomers,
    readCustomers,
    () => emptyCustomers,
  );
  const today = useReportingDate();
  const metrics = useMemo(() => getCustomerMetrics(customers, today), [customers, today]);
  const [tab, setTab] = useState("All");
  const [search, setSearch] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [sort, setSort] = useState("Revenue");
  const [formCustomer, setFormCustomer] = useState<
    StoredCustomer | null | undefined
  >(undefined);
  const [deleteCustomer, setDeleteCustomer] = useState<StoredCustomer | null>(
    null,
  );

  const visibleCustomers = useMemo(() => {
    const query = `${search} ${tableSearch}`.trim().toLowerCase();
    const matches = metrics.rows.filter((customer) => {
      const matchesSearch =
        !query ||
        `${customer.company} ${customer.contact} ${customer.email} ${customer.city} ${customer.id}`
          .toLowerCase()
          .includes(query);
      const matchesTab =
        tab === "All" ||
        (tab === "Active" && customer.status === "Active") ||
        (tab === "Overdue" &&
          (customer.overdueInvoices > 0 || customer.status === "Overdue" || customer.status === "Pending")) ||
        (tab === "Inactive" && customer.status === "Inactive");
      return (
        matchesSearch &&
        matchesTab &&
        (statusFilter === "All statuses" || customer.status === statusFilter)
      );
    });
    return [...matches].sort((a, b) =>
      sort === "Revenue"
        ? b.totalBilled - a.totalBilled
        : sort === "Revenue: Low to High"
          ? a.totalBilled - b.totalBilled
          : sort === "Name"
            ? a.company.localeCompare(b.company)
            : b.id.localeCompare(a.id),
    );
  }, [metrics.rows, search, tableSearch, tab, statusFilter, sort]);

  async function saveCustomer(
    values: Omit<StoredCustomer, "id">,
    existingId?: string,
  ) {
    const number =
      Math.max(
        1024,
        ...customers.map((item) => Number(item.id.replace("CUS-", "")) || 0),
      ) + 1;
    const updated: StoredCustomer = {
      ...values,
      id: existingId ?? `CUS-${number}`,
    };
    if (!(await saveCustomers(
      existingId
        ? customers.map((item) => (item.id === existingId ? updated : item))
        : [updated, ...customers],
    ))) return;
    setFormCustomer(undefined);
  }

  async function confirmDelete() {
    if (!deleteCustomer) return;
    if (!(await saveCustomers(customers.filter((item) => item.id !== deleteCustomer.id)))) return;
    setDeleteCustomer(null);
  }

  function exportCsv() {
    const rows = [
      [
        "Customer / Company",
        "Primary Contact",
        "Email",
        "Location",
        "Total Billed",
        "Outstanding",
        "Paid Invoices",
        "Overdue Invoices",
        "Status",
      ],
      ...visibleCustomers.map((customer) => [
        customer.company,
        customer.contact,
        customer.email,
        customer.city,
        String(customer.totalBilled),
        String(customer.outstanding),
        String(customer.paidInvoices),
        String(customer.overdueInvoices),
        customer.status,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "founder-os-customers.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const tabs = ["All", "Active", "Overdue", "Inactive"];
  const actionButtons = (
    <>
      <button
        type="button"
        onClick={exportCsv}
        className="inline-flex h-[35px] items-center gap-[6px] whitespace-nowrap rounded-[7px] border border-white/[0.14] bg-[#191a1b] px-3 text-[12px] text-white/85 transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <DownloadIcon />
        Export CSV
      </button>
      <button
        type="button"
        onClick={() => router.push(`/${encodeURIComponent(orgSlug)}/owner/customers/add`)}
        className="inline-flex h-[35px] items-center gap-[6px] whitespace-nowrap rounded-[7px] bg-[#20b987] px-3 text-[12px] font-medium text-white transition hover:bg-[#36c99b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <PlusIcon />
        Add Customer
      </button>
    </>
  );
  const { activeClients, monthly, newCustomers, overdueAccounts, overdueAmount, topClient, portfolioBilled } = metrics;
  const startOfMonthCount = customers.length - newCustomers;
  const growth = startOfMonthCount ? Math.round((newCustomers / startOfMonthCount) * 100) : null;
  const activeShare = customers.length ? Math.round((activeClients / customers.length) * 100) : 0;
  const topShare = topClient && portfolioBilled > 0 ? Math.round((topClient.totalBilled / portfolioBilled) * 100) : 0;
  function chartPoints(metric: "totalCustomers" | "activeClients" | "topClientBilled" | "overdueAccounts") {
    return monthly.map((month) => ({ label: month.label, value: month[metric] }));
  }
  const filterClass =
    "h-[35px] appearance-none shrink-0 rounded-[7px] border border-white/[0.12] bg-[#191a1b] py-0 pl-3 pr-9 text-[12px] text-white/75 outline-none transition focus:border-[#31bd91] focus:ring-2 focus:ring-[#31bd91]/15";

  return (
    <OwnerWorkspacePage
      activePage="Customers"
      title="Customers"
      description="Manage client relationships, billing details, and payment history."
      searchValue={search}
      onSearchChange={setSearch}
      actions={actionButtons}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[28px] lg:py-[10px]"
    >
      <style jsx global>{`
        @keyframes customer-draw {
          from {
            stroke-dashoffset: 1;
            opacity: 0.3;
          }
          to {
            stroke-dashoffset: 0;
            opacity: 1;
          }
        }
        @keyframes customer-rise {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .customer-chart-line {
          stroke-dasharray: 1;
          animation: customer-draw 1.1s cubic-bezier(0.2, 0.7, 0.2, 1) both;
        }
        .customer-chart-fill {
          transform-origin: bottom;
          animation: customer-rise 0.8s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .customer-chart-line,
          .customer-chart-fill {
            animation: none !important;
          }
        }
      `}</style>
      <div className="grid gap-[12px] sm:grid-cols-2 2xl:grid-cols-4">
        <SummaryCard
          title="Total Customers"
          value={customers.length.toLocaleString("en-IN")}
          tag={growth !== null ? `${growth > 0 ? "+" : ""}${growth}%` : newCustomers ? "New" : "0%"}
          tagClass="bg-[#143f30] text-[#77d9a9]"
          note={`${newCustomers > 0 ? "+" : ""}${newCustomers.toLocaleString("en-IN")} this month`}
          color="#55c997"
          points={chartPoints("totalCustomers")}
          chartDescription="Current customers by join month, cumulative"
          index={0}
        />
        <SummaryCard
          title="Active Clients"
          value={activeClients.toLocaleString("en-IN")}
          tag="Active"
          tagClass="bg-[#183753] text-[#7bc4ff]"
          note={`${activeShare}% of customers`}
          color="#60a5ef"
          points={chartPoints("activeClients")}
          chartDescription="Currently active clients by join month, cumulative"
          index={1}
        />
        <SummaryCard
          title="Top Client Contribution"
          value={money(topClient?.totalBilled ?? 0)}
          tag={`${topShare}%`}
          tagClass="bg-[#33214d] text-[#c197f5]"
          note={
            topClient
              ? `${topClient.company} (${topShare}%)`
              : "No billed invoices"
          }
          color="#ac7ce9"
          points={chartPoints("topClientBilled")}
          chartDescription="Top client's invoiced amount by issue month, cumulative"
          formatValue={money}
          index={2}
        />
        <SummaryCard
          title="Overdue Accounts"
          value={overdueAccounts.toLocaleString("en-IN")}
          tag={overdueAccounts ? "Action Needed" : "Up to date"}
          tagClass="bg-[#4d3516] text-[#f6c471]"
          note={`${money(overdueAmount)} overdue`}
          color="#f0bb5e"
          points={chartPoints("overdueAccounts")}
          chartDescription="Currently overdue accounts by earliest unpaid due month, cumulative"
          index={3}
        />
      </div>

      <section className="mt-[14px]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Customer status"
            className="flex items-center gap-1 border-b border-white/[0.08]"
          >
            {tabs.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                onClick={() => setTab(item)}
                className={`relative px-3 py-2 text-[12px] transition ${tab === item ? "font-medium text-[#68d5a6]" : "text-white/65 hover:text-white"}`}
              >
                {item}
                {tab === item && (
                  <span className="absolute inset-x-2 -bottom-px h-[2px] bg-[#54d2a0]" />
                )}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex h-[35px] w-[min(230px,calc(100vw-32px))] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1b] px-3 text-white/50">
              <SearchIcon />
              <input
                value={tableSearch}
                onChange={(event) => setTableSearch(event.target.value)}
                placeholder="Search customers..."
                aria-label="Search customers"
                className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-white/45"
              />
            </label>
            <div className="relative">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={filterClass}
              >
                {["All statuses", "Active", "Overdue", "Pending", "Inactive"].map(
                  (item) => (
                    <option key={item}>{item}</option>
                  ),
                )}
              </select>
              <SelectChevron />
            </div>
            <div className="relative">
              <select
                aria-label="Sort customers"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className={filterClass}
              >
                <option value="Revenue">Sort by: Revenue</option>
                <option value="Revenue: Low to High">Revenue: Low to High</option>
                <option value="Name">Name</option>
                <option value="Newest">Newest</option>
              </select>
              <SelectChevron />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[11px] border border-white/[0.13] bg-[linear-gradient(145deg,#1a1c1e,#141617)] shadow-[0_6px_20px_rgba(0,0,0,0.2)]">
          <table className="w-full min-w-[1010px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-white/[0.12] bg-white/[0.055] text-white/65">
                <th className="px-4 py-[11px] font-medium">
                  Customer / Company
                </th>
                <th className="px-4 py-[11px] font-medium">Primary Contact</th>
                <th className="px-4 py-[11px] font-medium">Total Billed</th>
                <th className="px-4 py-[11px] font-medium">Outstanding</th>
                <th className="px-4 py-[11px] font-medium">Invoices</th>
                <th className="px-4 py-[11px] font-medium">Status</th>
                <th className="px-4 py-[11px] text-center font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleCustomers.map((customer) => (
                <tr
                  key={customer.id}
                  className="border-b border-white/[0.1] last:border-b-0 transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-4 py-[11px]">
                    <Link
                      href={`${customerBase}/${encodeURIComponent(customer.id)}`}
                      className="group flex items-center gap-[10px]"
                    >
                      <span className="grid h-[36px] w-[36px] shrink-0 place-items-center rounded-full bg-[#313438] text-[12px] font-semibold text-white/90">
                        {customer.company
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((word) => word[0])
                          .join("")
                          .toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block whitespace-nowrap font-semibold text-white/95 group-hover:text-[#6bd8a8]">
                          {customer.company}
                        </span>
                        <span className="mt-0.5 block whitespace-nowrap text-[11px] text-white/55">
                          {customer.city}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-[11px]">
                    <p className="whitespace-nowrap font-medium text-white/90">
                      {customer.contact}
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[11px] text-white/60">
                      ({customer.email})
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-[11px] font-medium">
                    {money(customer.totalBilled)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-[11px] font-medium">
                    {money(customer.outstanding)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-[11px]">
                    {customer.overdueInvoices > 0 ? (
                      <span className="text-[#ec8c83]">
                        {customer.overdueInvoices} overdue
                      </span>
                    ) : (
                      <span className="text-[#75d7a8]">
                        {customer.paidInvoices} paid
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-[11px]">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-full px-[10px] py-[4px] ${statusStyles[customer.status]}`}
                    >
                      {customer.status}
                    </span>
                  </td>
                  <td className="px-3 py-[9px]">
                    <div className="flex justify-center gap-[4px]">
                      <IconButton
                        label={`Edit ${customer.company}`}
                        href={`${customerBase}/${encodeURIComponent(customer.id)}/edit`}
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        label={`View ${customer.company}`}
                        href={`${customerBase}/${encodeURIComponent(customer.id)}`}
                      >
                        <ViewIcon />
                      </IconButton>
                      <IconButton
                        label={`Email ${customer.contact}`}
                        href={`mailto:${customer.email}`}
                      >
                        <MailIcon />
                      </IconButton>
                      <IconButton
                        label={`Delete ${customer.company}`}
                        onClick={() => setDeleteCustomer(customer)}
                      >
                        <TrashIcon />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visibleCustomers.length === 0 && (
            <div className="py-12 text-center text-sm text-white/55">
              No customers match these filters.
            </div>
          )}
          <div className="flex items-center justify-between border-t border-white/[0.1] px-4 py-3 text-[11px] text-white/55">
            <span>
              Showing {visibleCustomers.length} of {customers.length} customers
            </span>
            <span>Amounts in INR</span>
          </div>
        </div>
      </section>
      {formCustomer !== undefined && (
        <CustomerForm
          customer={formCustomer ?? undefined}
          onClose={() => setFormCustomer(undefined)}
          onSave={saveCustomer}
        />
      )}
      {deleteCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            className="w-full max-w-[390px] rounded-xl border border-white/10 bg-[#1b1d1f] p-5 shadow-2xl"
          >
            <h2 id="delete-customer-title" className="text-lg font-semibold">
              Delete customer?
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Delete {deleteCustomer.company} and its customer record? This
              action cannot be undone.
            </p>
            <footer className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCustomer(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="rounded-lg bg-[#a43c38] px-4 py-2 text-sm font-medium hover:bg-[#bf4943]"
              >
                Delete Customer
              </button>
            </footer>
          </section>
        </div>
      )}
    </OwnerWorkspacePage>
  );
}

function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-[16px] w-[16px]"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="m12 4 4 4M3.5 16.5l3.8-.8L16 7a1.7 1.7 0 0 0-2.4-2.4l-8.7 8.7-.9 3.2ZM11.5 17h5" />
    </svg>
  );
}
function ViewIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-[16px] w-[16px]"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="M1.8 10s2.8-5.4 8.2-5.4 8.2 5.4 8.2 5.4-2.8 5.4-8.2 5.4S1.8 10 1.8 10Z" />
      <circle cx="10" cy="10" r="2.2" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-[16px] w-[16px]"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="2" y="4" width="16" height="12" rx="2" />
      <path d="m3 6 7 5 7-5" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-[16px] w-[16px]"
      stroke="#e87572"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      <path d="M3 5h14M7 5V3h6v2m-8 0 1 12h8l1-12m-6 3v6m3-6v6" />
    </svg>
  );
}
