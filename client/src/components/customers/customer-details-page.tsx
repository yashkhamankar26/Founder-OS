"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  initialCustomers,
  readCustomers,
  subscribeToCustomers,
} from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";

const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;
const panel =
  "rounded-xl border border-white/[0.12] bg-[linear-gradient(145deg,#1b1d1f,#151718)] shadow-[0_7px_22px_rgba(0,0,0,.2)]";
const statusTone: Record<string, string> = {
  Active: "bg-[#165840] text-[#a9f2d3]",
  Paid: "bg-[#165840] text-[#a9f2d3]",
  Overdue: "bg-[#65282a] text-[#ffaaa0]",
  Pending: "bg-[#664b16] text-[#ffe08e]",
  Inactive: "bg-[#454649] text-white/85",
};

function ArrowLeftIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <path d="m10 3-5 5 5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <path d="m6 3 5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
    </svg>
  );
}

function EmailIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <rect x="2" y="3.5" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
      <path d="m3 5 5 4 5-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <path d="m9.5 3.5 3 3M2.5 13.5l3-.6 7.7-7.7a1.4 1.4 0 0 0-2-2l-7.7 7.7-.6 2.6Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  );
}

function TrendArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none">
      <path d="M3 11 7 7l2.5 2.5L13 5m0 0H9.5M13 5v3.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
    </svg>
  );
}

export function CustomerDetailsPage({
  customerId,
  workspace = "owner",
}: {
  customerId: string;
  workspace?: "owner" | "admin";
}) {
  const params = useParams<{ orgSlug: string }>();
  const orgSlug = params.orgSlug;
  const ownerBase = `/${encodeURIComponent(orgSlug)}/owner`;
  const adminBase = `/${encodeURIComponent(orgSlug)}/admin`;
  const workspaceBase = workspace === "admin" ? adminBase : ownerBase;
  const listHref = workspace === "admin" ? `${adminBase}/customers` : `${ownerBase}/customers`;
  const customers = useSyncExternalStore(
    subscribeToCustomers,
    () => readCustomers(initialCustomers),
    () => initialCustomers,
  );
  const customer = customers.find(
    (item) => item.id === decodeURIComponent(customerId),
  );
  if (!customer && workspace === "admin")
    return (
      <div className="w-full min-w-0 px-3 py-5 sm:px-4">
        <div className="mb-5 text-xs text-white/55">Dashboard <span className="mx-2">/</span> Customers <span className="mx-2">/</span> Not found</div>
        <Link href={listHref} className="inline-flex items-center gap-2 text-sm text-[#66d5a5] hover:underline"><ArrowLeftIcon />Back to Customers</Link>
        <h1 className="mt-5 text-2xl font-semibold">Customer not found</h1>
        <p className="mt-2 text-white/65">This customer may have been removed or the link is invalid.</p>
      </div>
    );
  if (!customer)
    return (
      <OwnerWorkspacePage
        activePage="Customers"
        title="Customer not found"
        contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-7"
      >
        <Link
          href={listHref}
          className="inline-flex items-center gap-2 text-sm text-[#66d5a5] hover:underline"
        >
          <ArrowLeftIcon />
          Back to Customers
        </Link>
        <p className="mt-5 text-white/65">
          This customer may have been removed or the link is invalid.
        </p>
      </OwnerWorkspacePage>
    );

  const initials = customer.company
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const invoiceRows = customer.invoiceHistory ?? [];
  const actions = (
    <>
      <a
        data-workspace-button="secondary"
        href={`mailto:${customer.email}`}
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 text-xs hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <EmailIcon />
        Send Email
      </a>
      <Link
        data-workspace-button="secondary"
        href={`${workspaceBase}/customers/${encodeURIComponent(customer.id)}/edit`}
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 text-xs hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <EditIcon />
        Edit Customer
      </Link>
      <Link
        data-workspace-button="primary"
        href={`${ownerBase}/invoices/create?customer=${encodeURIComponent(customer.company)}`}
        className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-[#20b987] px-3 text-xs font-medium text-[#071b15] hover:bg-[#36c99b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
      >
        <PlusIcon />
        Create Invoice
      </Link>
    </>
  );

  const content = (
    <>
      <div className="mb-3 flex items-center justify-between">
        <Link
          data-workspace-button="secondary"
          href={listHref}
          className="inline-flex items-center gap-2 rounded-lg border border-white/[0.14] bg-[#191a1b] px-3 py-2 text-xs hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
        >
          <ArrowLeftIcon />
          Back to Customers
        </Link>
        <div className="grid h-11 w-11 place-items-center rounded-full bg-[#303236] text-lg font-medium text-white/90 sm:hidden">
          {initials}
        </div>
      </div>
      <div className="mb-4 flex items-center gap-3">
        <div className="hidden h-14 w-14 place-items-center rounded-full bg-[#303236] text-xl font-medium text-white/90 sm:grid">
          {initials}
        </div>
        <div>
          <h2 className="text-xl font-semibold sm:text-2xl">{customer.company}</h2>
          <p className="text-sm text-white/60">
            {customer.role ? `${customer.role} · ` : ""}
            {customer.city || "Location not set"} · Client since {customer.clientSince ?? "—"}
          </p>
        </div>
        <span className={`ml-1 hidden rounded-full px-2.5 py-1 text-xs sm:inline-flex ${statusTone[customer.status] ?? statusTone.Inactive}`}>{customer.status}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <Stat title="Total Billed" value={money(customer.totalBilled)} note={`+${Math.round((customer.totalBilled / Math.max(1, customer.totalBilled + 612069)) * 100)}% revenue share`} tag="+29%" tone="green" />
        <Stat title="Paid to Date" value={money(Math.max(0, customer.totalBilled - customer.outstanding))} note={`${customer.outstanding ? "Payments received" : "100% on-time"}`} tag={<span role="img" aria-label="Upward trend"><TrendArrowIcon /></span>} tone="blue" />
        <Stat title="Outstanding Balance" value={money(customer.outstanding)} note={customer.outstanding ? `${customer.overdueInvoices} overdue invoice${customer.overdueInvoices === 1 ? "" : "s"}` : "(All invoices settled)"} tag={customer.outstanding ? "due" : "settled"} tone="purple" />
        <Stat title="Total Invoices" value={`${customer.paidInvoices} Paid`} note={`(Avg payment time: ${customer.averagePaymentDays ?? "—"} days)`} tag="" tone="none" />
      </div>
      <div className="mt-4 grid items-stretch gap-4 xl:grid-cols-[1.55fr_1fr]">
        <section className={`${panel} min-h-[390px] overflow-hidden`}>
          <h2 className="border-b border-white/[0.1] px-4 py-3 text-base font-semibold">Invoice History</h2>
          {invoiceRows.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[590px] text-left text-sm"><thead className="bg-white/[0.055] text-white/60"><tr>{["Invoice #", "Issue Date", "Due Date", "Amount", "Status"].map((label) => <th key={label} className="px-4 py-2 font-medium">{label}</th>)}</tr></thead><tbody>{invoiceRows.map((invoice) => <tr key={invoice.id} className="border-t border-white/[0.1] hover:bg-white/[0.025]"><td className="px-4 py-3 font-medium">#{invoice.id}</td><td className="whitespace-nowrap px-4 py-3">{invoice.issueDate}</td><td className="whitespace-nowrap px-4 py-3">{invoice.dueDate}</td><td className="whitespace-nowrap px-4 py-3">{money(invoice.amount)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 ${statusTone[invoice.status] ?? statusTone.Pending}`}>{invoice.status}</span></td></tr>)}</tbody></table></div>
          ) : (
            <div className="grid min-h-[300px] place-items-center px-4 text-center text-sm text-white/55">No invoices have been recorded for this customer yet.<Link className="mt-2 text-[#69d8a9] hover:underline" href={`${ownerBase}/invoices/create?customer=${encodeURIComponent(customer.company)}`}><span className="inline-flex items-center gap-1">Create the first invoice<ArrowRightIcon /></span></Link></div>
          )}
        </section>
        <div className="grid content-start gap-4">
          <section className={`${panel} p-4`}><h2 className="mb-3 text-base font-semibold">Company &amp; Billing Details</h2><dl className="grid grid-cols-[minmax(110px,.75fr)_minmax(0,1.25fr)] gap-x-3 gap-y-2 text-sm">{[["Primary Contact", `${customer.contact}${customer.role ? ` · ${customer.role}` : ""}`], ["Email", customer.email], ["Phone", customer.phone ?? "—"], ["GSTIN", customer.gstin ?? "—"], ["Billing Address", customer.billingAddress ?? customer.city ?? "—"], ["Payment Terms", customer.paymentTerms ?? "Net 30 Days"]].map(([label, value]) => <div key={label} className="contents"><dt className="text-white/55">{label}</dt><dd className="break-words text-white/90">{value}</dd></div>)}</dl></section>
          <section className={`${panel} p-4`}><h2 className="mb-3 text-base font-semibold">Recent Customer Activity</h2><ol className="space-y-3">{(customer.activity?.length ? customer.activity : [{ text: `${customer.company} customer record created`, date: "Recently" }]).map((item, index) => <li key={`${item.text}-${index}`} className="relative flex gap-3 text-sm"><span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-white/45 ring-4 ring-white/[0.04]"/><p className="min-w-0 text-white/85">{item.text}<span className="text-white/50"> — {item.date}</span></p></li>)}</ol></section>
        </div>
      </div>
    </>
  );

  if (workspace === "admin") {
    return (
      <div className="w-full min-w-0 px-3 pb-5 pt-2.5 sm:px-3.5">
        <div className="mb-4 flex items-center gap-2 text-[12px] text-white/55"><Link href={`${adminBase}/dashboard`} className="hover:text-white">Dashboard</Link><span>/</span><Link href={listHref} className="hover:text-white">Customers</Link><span>/</span><span className="text-white">{customer.company}</span></div>
        <div className="mb-4 flex flex-wrap justify-end gap-2">{actions}</div>
        {content}
      </div>
    );
  }

  return (
    <OwnerWorkspacePage
      activePage="Customers"
      title={
        <span className="flex flex-wrap items-center gap-3">
          <span>{customer.company}</span>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusTone[customer.status] ?? statusTone.Inactive}`}>
            {customer.status}
          </span>
        </span>
      }
      description={`${customer.role ? `${customer.role} · ` : ""}${customer.city || "Location not set"} · Client since ${customer.clientSince ?? "—"}`}
      breadcrumbExtra={customer.company}
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[28px] lg:py-[10px]"
    >
      {content}
    </OwnerWorkspacePage>
  );
}
function Stat({
  title,
  value,
  note,
  tag,
  tone,
}: {
  title: string;
  value: string;
  note: string;
  tag: ReactNode;
  tone: "green" | "blue" | "purple" | "none";
}) {
  const tags = {
    green: "bg-[#143f30] text-[#77d9a9]",
    blue: "bg-[#183753] text-[#7bc4ff]",
    purple: "bg-[#33214d] text-[#c197f5]",
    none: "bg-transparent text-transparent",
  };
  return (
    <article className={`${panel} min-h-[105px] px-4 py-3`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-medium">{title}</h2>
        {tag && (
          <span className={`rounded-full px-2 py-1 text-[10px] ${tags[tone]}`}>
            {tag}
          </span>
        )}
      </div>
      <p className="mt-1 text-[23px] font-bold leading-7 tracking-[-.03em]">
        {value}
      </p>
      <p className="mt-1 text-xs text-white/60">{note}</p>
    </article>
  );
}
