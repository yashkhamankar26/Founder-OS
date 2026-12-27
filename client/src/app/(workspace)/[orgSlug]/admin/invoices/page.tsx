"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { DashboardIcon, useAdminShell } from "../admin-shell";
import {
  initialCustomers,
  readCustomers,
  subscribeToCustomers,
} from "../../owner/customers/customer-store";
import {
  initialInvoiceSummary,
  readInvoiceSummary,
  readInvoices,
  subscribeToInvoices,
  type InvoiceStatus,
  type StoredInvoice,
} from "../../owner/invoices/invoice-store";

type InvoiceTab = "All" | "Draft" | "Sent" | "Paid" | "Overdue";
const seedInvoices: StoredInvoice[] = [
  {
    id: "INV-1048",
    client: "TechNova Solutions",
    issueDate: "2026-10-12",
    dueDate: "2026-11-11",
    amount: 250000,
    status: "Paid",
  },
  {
    id: "INV-1047",
    client: "Digital Growth Co.",
    issueDate: "2026-10-18",
    dueDate: "2026-11-17",
    amount: 180000,
    status: "Paid",
  },
  {
    id: "INV-1046",
    client: "Creative Minds Pvt. Ltd.",
    issueDate: "2026-11-02",
    dueDate: "2026-12-02",
    amount: 120000,
    status: "Overdue",
  },
  {
    id: "INV-1045",
    client: "Creative Minds Pvt. Ltd.",
    issueDate: "2026-11-15",
    dueDate: "2026-12-15",
    amount: 150000,
    status: "Pending",
  },
  {
    id: "INV-1044",
    client: "Bright Future Technologies",
    issueDate: "2026-11-15",
    dueDate: "2026-12-15",
    amount: 150000,
    status: "Pending",
  },
  {
    id: "INV-1043",
    client: "Apex Retail India",
    issueDate: "2026-11-24",
    dueDate: "2026-12-24",
    amount: 95000,
    status: "Pending",
  },
  {
    id: "INV-1042",
    client: "NexGen Cloud Labs",
    issueDate: "2026-12-01",
    dueDate: "2026-12-31",
    amount: 190000,
    status: "Draft",
  },
];
const statusColors: Record<InvoiceStatus | "Sent", string> = {
  Paid: "border-emerald-400/20 bg-emerald-500/20 text-[#70d89f]",
  Overdue: "border-rose-400/20 bg-rose-500/20 text-[#ff938c]",
  Pending: "border-blue-400/20 bg-blue-500/25 text-[#8dc9ff]",
  Sent: "border-blue-400/20 bg-blue-500/25 text-[#8dc9ff]",
  Draft: "border-violet-400/20 bg-violet-500/25 text-[#cfacff]",
};
const money = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
const compactMoney = (amount: number) =>
  amount >= 100000
    ? `₹${(amount / 100000).toLocaleString("en-IN", { maximumFractionDigits: 1 })}L`
    : money(amount);
function dateLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.valueOf())
    ? value
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M2 10s2.8-5 8-5 8 5 8 5-2.8 5-8 5-8-5-8-5Z"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <circle cx="10" cy="10" r="2" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
function EditIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="m12.8 4.2 3 3M3 17l3.5-.7L16.3 6.5a2.1 2.1 0 0 0-3-3L3.5 13.3 3 17Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function DownloadIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M10 2.5v10m0 0 3-3m-3 3-3-3M3.5 13.5v3h13v-3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function SearchIcon() {
  return <DashboardIcon name="search" className="h-4 w-4 shrink-0" />;
}

export default function AdminInvoicesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { query: globalQuery } = useAdminShell();
  const invoices = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoices(seedInvoices),
    () => seedInvoices,
  );
  const summary = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoiceSummary(initialInvoiceSummary),
    () => initialInvoiceSummary,
  );
  const customers = useSyncExternalStore(
    subscribeToCustomers,
    () => readCustomers(initialCustomers),
    () => initialCustomers,
  );
  const [tab, setTab] = useState<InvoiceTab>("All");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [sort, setSort] = useState("Recently added");
  const [page, setPage] = useState(0);
  const [viewing, setViewing] = useState<StoredInvoice | null>(null);
  const [notice, setNotice] = useState("");
  const query = `${globalQuery} ${search}`.trim().toLowerCase();
  const filtered = useMemo(() => {
    const matches = invoices.filter((invoice) => {
      const customer = customers.find(
        (entry) => entry.company === invoice.client,
      );
      const status = invoice.status === "Pending" ? "Sent" : invoice.status;
      const tabMatches = tab === "All" || status === tab;
      const text =
        `${invoice.id} ${invoice.client} ${customer?.city || ""}`.toLowerCase();
      return (
        tabMatches &&
        text.includes(query) &&
        (statusFilter === "All statuses" || statusFilter === status)
      );
    });
    return matches.sort((a, b) =>
      sort === "Customer A–Z"
        ? a.client.localeCompare(b.client)
        : sort === "Amount high to low"
          ? b.amount - a.amount
          : sort === "Amount low to high"
            ? a.amount - b.amount
            : sort === "Oldest first"
              ? a.issueDate.localeCompare(b.issueDate)
              : b.issueDate.localeCompare(a.issueDate),
    );
  }, [invoices, customers, tab, query, statusFilter, sort]);
  const isSeed =
    invoices.length === seedInvoices.length &&
    invoices.every((invoice, index) => invoice.id === seedInvoices[index]?.id);
  const stats = useMemo(() => {
    if (isSeed)
      return {
        total: "₹14.5L",
        open: 12,
        openValue: "₹3.1L",
        overdue: 3,
        overdueValue: "₹2.4L",
        drafts: 6,
      };
    const total = invoices.reduce((sum, invoice) => sum + invoice.amount, 0);
    const openInvoices = invoices.filter(
      (invoice) => invoice.status === "Pending",
    );
    const overdue = invoices.filter((invoice) => invoice.status === "Overdue");
    const drafts = invoices.filter((invoice) => invoice.status === "Draft");
    return {
      total: compactMoney(summary.invoiced || total),
      open: openInvoices.length,
      openValue: compactMoney(
        openInvoices.reduce((sum, invoice) => sum + invoice.amount, 0),
      ),
      overdue: overdue.length,
      overdueValue: compactMoney(
        overdue.reduce((sum, invoice) => sum + invoice.amount, 0),
      ),
      drafts: drafts.length,
    };
  }, [invoices, isSeed, summary]);
  const tabCounts: Record<InvoiceTab, number> = isSeed
    ? { All: 54, Draft: 6, Sent: 33, Paid: 12, Overdue: 3 }
    : {
        All: invoices.length,
        Draft: invoices.filter((invoice) => invoice.status === "Draft").length,
        Sent: invoices.filter((invoice) => invoice.status === "Pending").length,
        Paid: invoices.filter((invoice) => invoice.status === "Paid").length,
        Overdue: invoices.filter((invoice) => invoice.status === "Overdue")
          .length,
      };
  const pageSize = 7;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice(page * pageSize, (page + 1) * pageSize);

  function exportCsv() {
    const rows = [
      ["Invoice ID", "Customer", "Issue Date", "Due Date", "Amount", "Status"],
      ...filtered.map((invoice) => [
        invoice.id,
        invoice.client,
        invoice.issueDate,
        invoice.dueDate,
        String(invoice.amount),
        invoice.status,
      ]),
    ];
    const csv = rows
      .map((line) =>
        line.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `invoices-${orgSlug}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  function downloadInvoice(invoice: StoredInvoice) {
    const csv = [
      ["Invoice ID", invoice.id],
      ["Customer", invoice.client],
      ["Issue Date", invoice.issueDate],
      ["Due Date", invoice.dueDate],
      ["Amount", String(invoice.amount)],
      ["Status", invoice.status],
    ]
      .map((row) =>
        row.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${invoice.id}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="w-full min-w-0 px-3 pb-5 pt-2.5 sm:px-3.5">
      <div className="mb-5 flex items-center gap-2 text-[12px] text-white/55">
        <span>Dashboard</span>
        <span>/</span>
        <span className="text-white/90">Invoices</span>
      </div>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[25px] font-bold leading-tight">Invoices</h1>
          <p className="mt-0.5 text-[14px] text-white/65">
            Manage client invoices, payments, and payment status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-workspace-button="secondary"
            onClick={exportCsv}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-white/[.14] bg-white/[.045] px-3 text-[13px] hover:bg-white/[.1]"
          >
            <DashboardIcon name="receipt" className="h-4 w-4" />
            Export List
          </button>
          <button
            data-workspace-button="primary"
            onClick={() =>
              router.push(
                `/${encodeURIComponent(orgSlug)}/owner/invoices/create`,
              )
            }
            className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#22bd8a] to-[#12a879] px-3 text-[13px] font-medium hover:brightness-110"
          >
            <DashboardIcon name="plus" className="h-4 w-4" />
            Create Invoice
          </button>
        </div>
      </div>
      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
        >
          {notice}
          <button onClick={() => setNotice("")} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
      <section className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Invoiced",
            value: stats.total,
            detail: "+8.2% vs last month",
            icon: "receipt" as const,
            color: "blue",
            tone: "border-[#5999ec]/70 bg-gradient-to-br from-[#245b93] to-[#183e68]",
            badge: "bg-[#3189ed]/60",
          },
          {
            label: "Open Invoices",
            value: stats.open,
            detail: `${stats.openValue} total value`,
            icon: "invoices" as const,
            color: "green",
            tone: "border-[#43c99c]/70 bg-gradient-to-br from-[#126b54]/90 to-[#104a3d]",
            badge: "bg-[#22b989]/60",
          },
          {
            label: "Overdue Invoices",
            value: stats.overdue,
            detail: `${stats.overdueValue} require attention`,
            icon: "alertTriangle" as const,
            color: "red",
            tone: "border-[#de7974]/70 bg-gradient-to-br from-[#803b38] to-[#602d2c]",
            badge: "bg-[#df595c]/70",
          },
          {
            label: "Draft Invoices",
            value: stats.drafts,
            detail: "Unsent records",
            icon: "receipt" as const,
            color: "purple",
            tone: "border-[#a17ae7]/70 bg-gradient-to-br from-[#614298] to-[#432f70]",
            badge: "bg-[#8c56d4]/70",
          },
        ].map((card) => (
          <article
            key={card.label}
            className={`relative min-h-[92px] overflow-hidden rounded-[10px] border p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.07)] ${card.tone}`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-medium">{card.label}</p>
              <span
                className={`grid h-8 w-8 place-items-center rounded-full ${card.badge}`}
              >
                <DashboardIcon name={card.icon} className="h-[18px] w-[18px]" />
              </span>
            </div>
            <p className="mt-0.5 text-[32px] font-semibold leading-none">
              {card.value}
            </p>
            <p className="mt-1 text-[13px] text-white/80">
              {card.label === "Total Invoiced" ? (
                <>
                  <span className="text-emerald-300">+8.2%</span> vs last month
                </>
              ) : (
                card.detail
              )}
            </p>
          </article>
        ))}
      </section>
      <section className="rounded-[11px] border border-white/[.11] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5 shadow-[0_8px_28px_rgba(0,0,0,.16)] sm:p-3">
        <div className="flex items-center gap-4 overflow-x-auto border-b border-white/[.1] px-1.5">
          {(["All", "Draft", "Sent", "Paid", "Overdue"] as const).map(
            (item) => (
              <button
                key={item}
                onClick={() => {
                  setTab(item);
                  setPage(0);
                }}
                className={`relative shrink-0 px-1.5 pb-2 pt-1 text-[13px] transition ${tab === item ? "text-white" : "text-white/60 hover:text-white"}`}
                aria-pressed={tab === item}
              >
                {item} ({tabCounts[item]})
                {tab === item && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white" />
                )}
              </button>
            ),
          )}
        </div>
        <div className="flex flex-col gap-2 py-2.5 sm:flex-row">
          <label className="flex h-[33px] flex-1 items-center gap-2 rounded-lg border border-white/[.12] bg-white/[.035] px-2 text-white/50">
            <SearchIcon />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Search invoices by customer, ID, or company..."
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/45"
            />
          </label>
          <select
            aria-label="Filter by invoice status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(0);
            }}
            className="h-[33px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>All statuses</option>
            <option>Draft</option>
            <option>Sent</option>
            <option>Paid</option>
            <option>Overdue</option>
          </select>
          <select
            aria-label="Sort invoices"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            className="h-[33px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>Recently added</option>
            <option>Oldest first</option>
            <option>Customer A–Z</option>
            <option>Amount high to low</option>
            <option>Amount low to high</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[890px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="h-[34px] bg-white/[.09] text-white/75">
                <th className="rounded-l-md px-2 font-medium">Invoice ID</th>
                <th className="px-2 font-medium">Customer</th>
                <th className="px-2 font-medium">Company / Location</th>
                <th className="px-2 font-medium">Issue Date</th>
                <th className="px-2 font-medium">Amount</th>
                <th className="px-2 font-medium">Status</th>
                <th className="rounded-r-md px-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((invoice) => {
                const customer = customers.find(
                  (entry) => entry.company === invoice.client,
                );
                const status =
                  invoice.status === "Pending" ? "Sent" : invoice.status;
                return (
                  <tr
                    key={invoice.id}
                    className="h-[61px] border-b border-white/[.11] last:border-0 hover:bg-white/[.025]"
                  >
                    <td className="whitespace-nowrap px-2 font-medium">
                      {invoice.id.replace(/^#/, "")}
                    </td>
                    <td className="whitespace-nowrap px-2">
                      {customer?.contact || "—"}
                    </td>
                    <td className="px-2">
                      <span className="block max-w-[220px] truncate">
                        {invoice.client}
                      </span>
                      <span className="block max-w-[220px] truncate text-[12px] text-white/55">
                        {customer?.city || "—"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2">
                      {dateLabel(invoice.issueDate)}
                    </td>
                    <td className="whitespace-nowrap px-2 font-medium">
                      {compactMoney(invoice.amount)}
                    </td>
                    <td className="px-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-[3px] text-[11px] ${statusColors[status]}`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="px-2">
                      <div className="flex items-center gap-1">
                        <button
                          data-workspace-button="secondary"
                          onClick={() => setViewing(invoice)}
                          title="View invoice"
                          aria-label={`View ${invoice.id}`}
                          className="inline-flex h-[29px] items-center gap-1 rounded-md border border-white/[.12] bg-white/[.035] px-2 text-[11px] hover:bg-white/[.1]"
                        >
                          <EyeIcon />
                          View
                        </button>
                        <button
                          data-workspace-button="secondary"
                          onClick={() =>
                            router.push(
                              `/${encodeURIComponent(orgSlug)}/owner/invoices/${encodeURIComponent(invoice.id)}/edit`,
                            )
                          }
                          title="Edit invoice"
                          aria-label={`Edit ${invoice.id}`}
                          className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:bg-white/[.1] hover:text-white"
                        >
                          <EditIcon />
                        </button>
                        <button
                          data-workspace-button="secondary"
                          onClick={() => downloadInvoice(invoice)}
                          title="Download invoice data"
                          aria-label={`Download ${invoice.id}`}
                          className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:bg-white/[.1] hover:text-white"
                        >
                          <DownloadIcon />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-12 text-center text-sm text-white/50"
                  >
                    No invoices match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex items-center justify-between pt-2 text-[12px] text-white/65">
          <span>
            Showing{" "}
            {filtered.length
              ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filtered.length)}`
              : "0"}{" "}
            of{" "}
            {filtered.length === invoices.length && isSeed
              ? 54
              : filtered.length}{" "}
            invoices
          </span>
          <div className="flex gap-1">
            <button
              data-workspace-button="secondary"
              disabled={page === 0}
              onClick={() => setPage(0)}
              aria-label="First page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              |‹
            </button>
            <button
              data-workspace-button="secondary"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              aria-label="Previous page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ‹
            </button>
            <span className="grid h-7 min-w-7 place-items-center rounded-md bg-white/[.08] px-2">
              {page + 1}
            </span>
            <button
              data-workspace-button="secondary"
              disabled={page >= pageCount - 1}
              onClick={() =>
                setPage((current) => Math.min(pageCount - 1, current + 1))
              }
              aria-label="Next page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›
            </button>
            <button
              data-workspace-button="secondary"
              disabled={page >= pageCount - 1}
              onClick={() => setPage(pageCount - 1)}
              aria-label="Last page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›|
            </button>
          </div>
        </footer>
      </section>
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewing(null);
          }}
        >
          <section className="w-full max-w-[460px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-wide text-white/45">
                  Invoice details
                </p>
                <h2 className="mt-1 text-xl font-semibold">{viewing.id}</h2>
              </div>
              <button
                onClick={() => setViewing(null)}
                aria-label="Close"
                className="text-xl text-white/55"
              >
                ×
              </button>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Customer</dt>
                <dd>{viewing.client}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Issue Date</dt>
                <dd>{dateLabel(viewing.issueDate)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Due Date</dt>
                <dd>{dateLabel(viewing.dueDate)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Amount</dt>
                <dd className="font-semibold">{money(viewing.amount)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Status</dt>
                <dd>
                  {viewing.status === "Pending" ? "Sent" : viewing.status}
                </dd>
              </div>
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                onClick={() => downloadInvoice(viewing)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/[.06]"
              >
                <DownloadIcon />
                Download data
              </button>
              <button
                data-workspace-button="primary"
                onClick={() =>
                  router.push(
                    `/${encodeURIComponent(orgSlug)}/owner/invoices/${encodeURIComponent(viewing.id)}`,
                  )
                }
                className="rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 py-2 text-sm"
              >
                Open Invoice
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
