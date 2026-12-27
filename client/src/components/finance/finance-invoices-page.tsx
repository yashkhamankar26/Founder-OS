"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { useReportingDate } from "@/hooks/use-reporting-date";
import Link from "next/link";
import {
  readInvoices,
  subscribeToInvoices,
  type StoredInvoice,
} from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";

export type FinanceInvoice = StoredInvoice & {
  project?: string;
  paidAmount: number;
  balance: number;
  aging: string;
};
type InvoiceTab = "All" | "Current" | "Overdue" | "Draft";
const emptyInvoices: FinanceInvoice[] = [];
const panel =
  "rounded-[10px] border border-white/[.12] bg-[linear-gradient(145deg,#171a1a,#121414)] shadow-[0_5px_18px_rgba(0,0,0,.14)]";
const money = (amount: number) =>
  "₹" + Math.round(amount).toLocaleString("en-IN");

type InvoiceIconName = "eye" | "send" | "payment" | "search" | "plus";

const invoiceIconPaths: Record<InvoiceIconName, string> = {
  eye: "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z",
  send: "M22 2 11 13M22 2 15 22l-4-9-9-4 20-7Z",
  payment: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM12 8v8M8 12h8",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35",
  plus: "M12 5v14M5 12h14",
};

function InvoiceIcon({
  name,
  className,
}: {
  name: InvoiceIconName;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={invoiceIconPaths[name]} />
    </svg>
  );
}

export default function FinanceInvoicesPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const today = useReportingDate();
  const stored = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoices() as FinanceInvoice[],
    () => emptyInvoices,
  );
  const invoices = useMemo(() => stored.map((item) => {
    const invoice = item as FinanceInvoice;
    const paidAmount = invoice.paidAmount ?? (invoice.status === "Paid" ? invoice.amount : 0);
    const balance = Math.max(0, Math.round(invoice.amount * 100) - Math.round(paidAmount * 100)) / 100;
    const overdue = Math.floor((Date.parse(today) - Date.parse(invoice.dueDate)) / 86400000);
    const actualStatus = invoice.status === "Draft" ? "Draft" : balance === 0 ? "Paid" : overdue > 0 ? "Overdue" : "Pending";
    return { ...invoice, paidAmount, balance, status: actualStatus,
      aging: actualStatus === "Draft" ? "Draft" : actualStatus === "Paid" ? "Paid" :
        overdue > 60 ? "Overdue 60d+" : overdue > 30 ? "Overdue 31-60d" : overdue > 0 ? "Overdue 1-30d" : "Current",
      project: invoice.project ?? "General",
    } satisfies FinanceInvoice;
  }), [stored, today]);
  const [tab, setTab] = useState<InvoiceTab>("All");
  const [search, setSearch] = useState("");
  const [client, setClient] = useState("All Clients");
  const [project, setProject] = useState("All Projects");
  const [status, setStatus] = useState("All Statuses");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FinanceInvoice | null>(null);
  const filtered = useMemo(
    () =>
      invoices.filter((invoice) => {
        const text = [invoice.id, invoice.client, invoice.project]
          .join(" ")
          .toLowerCase();
        const isOverdue =
          invoice.status === "Overdue" || invoice.aging.startsWith("Overdue");
        return (
          text.includes(search.toLowerCase()) &&
          (tab === "All" ||
            (tab === "Current" &&
              !isOverdue &&
              invoice.status !== "Draft" &&
              invoice.status !== "Paid") ||
            (tab === "Overdue" && isOverdue) ||
            (tab === "Draft" && invoice.status === "Draft")) &&
          (client === "All Clients" || invoice.client === client) &&
          (project === "All Projects" || invoice.project === project) &&
          (status === "All Statuses" ||
            invoice.status === status ||
            invoice.aging === status)
        );
      }),
    [invoices, search, tab, client, project, status],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 6));
  const visible = filtered.slice((page - 1) * 6, page * 6);
  const currentReceivable = invoices
    .filter((item) => item.aging === "Current" || item.aging === "Due Soon")
    .reduce((sum, item) => sum + item.balance, 0);
  const overdueReceivable = invoices
    .filter((item) => item.aging.startsWith("Overdue"))
    .reduce((sum, item) => sum + item.balance, 0);
  const totalReceivable = currentReceivable + overdueReceivable;
  const badDebt = invoices
    .filter((item) => item.aging === "Overdue 60d+")
    .reduce((sum, item) => sum + item.balance, 0);

  function sendReminder(invoice: FinanceInvoice) {
    router.push("/" + encodeURIComponent(orgSlug) + "/finance/collections?invoice=" + encodeURIComponent(invoice.id));
  }
  const tabs: InvoiceTab[] = ["All", "Current", "Overdue", "Draft"];
  const tabCount = (name: InvoiceTab) =>
    name === "All"
      ? invoices.length
      : name === "Current"
        ? invoices.filter(
            (item) =>
              !item.aging.startsWith("Overdue") &&
              item.status !== "Draft" &&
              item.status !== "Paid",
          ).length
        : name === "Overdue"
          ? invoices.filter((item) => item.aging.startsWith("Overdue")).length
          : invoices.filter((item) => item.status === "Draft").length;
  return (
    <main className="min-h-full bg-[#0d0f0f] px-3 py-3 text-white sm:px-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-white/60">
        <p>
          <Link
            href={"/" + encodeURIComponent(orgSlug) + "/finance/dashboard"}
            className="text-emerald-300 hover:text-emerald-200"
          >
            Finance Dashboard
          </Link>
          &nbsp; / &nbsp;
          <span className="text-white">Invoices &amp; Receivables</span>
        </p>
        <select
          aria-label="Date range"
          className="h-[28px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[10px] text-white"
        >
          <option>Last 30 Days</option>
          <option>Last 90 Days</option>
          <option>This Quarter</option>
          <option>This Year</option>
        </select>
      </div>
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[23px] font-bold tracking-[-.025em]">
            Invoices &amp; Receivables
          </h1>
          <p className="mt-0.5 text-[13px] text-white/65">
            Create, track, and manage client invoices and receivable aging.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            data-workspace-button="secondary"
            href={
              "/" +
              encodeURIComponent(orgSlug) +
              "/finance/invoices/record-payment?invoiceId=" +
              encodeURIComponent(invoices.find((item) => item.balance > 0)?.id ?? "")
            }
            className="inline-flex h-[36px] items-center gap-2 rounded-[8px] border border-white/[.14] bg-[#191b1d] px-3 text-[12px] font-medium text-white transition-colors hover:border-white/25 hover:bg-white/[.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#32bd92]"
          >
            <InvoiceIcon name="payment" className="h-4 w-4" />
            Record Payment
          </Link>
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={() => router.push("/" + encodeURIComponent(orgSlug) + "/finance/collections")}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-3 text-[11px] hover:bg-white/[.06]"
          >
            Review Reminders
          </button>
          <Link
            data-workspace-button="primary"
            href={"/" + encodeURIComponent(orgSlug) + "/finance/invoices/create"}
            className="inline-flex h-[32px] items-center gap-1.5 rounded-[7px] bg-[#147a5e] px-3 text-[12px] font-medium text-white hover:bg-[#116b52]"
          >
            <InvoiceIcon name="plus" className="h-3.5 w-3.5" />
            Create Invoice
          </Link>
        </div>
      </header>

      <section className="mb-[9px] grid gap-[9px] sm:grid-cols-2 xl:grid-cols-4">
        <Summary
          title="1) Total Receivables:"
          value={money(totalReceivable)}
          note="Money customers owe"
          badge="+12.5%"
          tone="green"
        />
        <Summary
          title="2) Current:"
          value={money(currentReceivable)}
          note="Due within 30 days"
          badge="Current"
          tone="blue"
        />
        <Summary
          title="3) Overdue:"
          value={money(overdueReceivable)}
          note="1+ days overdue"
          badge="Amber"
          tone="amber"
        />
        <Summary
          title="4) Bad Debt / Provision:"
          value={money(badDebt)}
          note="Highly unlikely recovery"
          badge="Highly"
          tone="red"
        />
      </section>

      <section className={panel + " p-[9px] sm:p-[10px]"}>
        <nav
          aria-label="Invoice status"
          className="flex gap-1 border-b border-white/[.1] px-1 pb-1.5"
        >
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setTab(name);
                setPage(1);
              }}
              className={[
                "relative px-2 py-1.5 text-[12px]",
                tab === name
                  ? "text-white after:absolute after:bottom-[-6px] after:left-1 after:right-1 after:h-[2px] after:bg-[#43d2a5]"
                  : "text-white/65 hover:text-white",
              ].join(" ")}
            >
              {name} <span className="text-white/50">({tabCount(name)})</span>
            </button>
          ))}
        </nav>
        <div className="my-2 grid gap-2 sm:grid-cols-[minmax(200px,1fr)_repeat(3,minmax(110px,.2fr))]">
          <label className="flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-white/55">
            <InvoiceIcon name="search" className="h-3.5 w-3.5 shrink-0" />
            <input
              aria-label="Search invoices"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search by invoice ID, client name, or reference..."
              className="w-full min-w-0 bg-transparent text-[11px] text-white outline-none placeholder:text-white/50"
            />
          </label>
          <select
            aria-label="Filter client"
            value={client}
            onChange={(event) => {
              setClient(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Clients</option>
            {Array.from(new Set(invoices.map((item) => item.client))).map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
          <select
            aria-label="Filter project"
            value={project}
            onChange={(event) => {
              setProject(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Projects</option>
            {Array.from(new Set(invoices.map((item) => item.project))).map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="h-[32px] rounded-[7px] border border-white/[.14] bg-[#191b1d] px-2 text-[11px] text-white"
          >
            <option>All Statuses</option>
            {[
              "Paid",
              "Pending",
              "Overdue",
              "Draft",
              "Current",
              "Due Soon",
              "Overdue 1-30d",
              "Overdue 31-60d",
              "Overdue 60d+",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[990px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-white/[.075] text-white/75">
                {[
                  "Inv ID",
                  "Issue Date",
                  "Due Date",
                  "Client Name / Project",
                  "Original Amt",
                  "Amt Paid",
                  "Balance",
                  "Ageing / Status",
                  "Actions",
                ].map((name) => (
                  <th
                    key={name}
                    className={
                      "px-2 py-2 font-medium " +
                      ([
                        "Original Amt",
                        "Amt Paid",
                        "Balance",
                        "Actions",
                      ].includes(name)
                        ? "text-right"
                        : "")
                    }
                  >
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const pill =
                  item.status === "Paid"
                    ? "border-emerald-400/35 bg-emerald-500/20 text-emerald-200"
                    : item.status === "Draft"
                      ? "border-violet-400/35 bg-violet-500/20 text-violet-200"
                      : item.aging === "Current"
                        ? "border-blue-400/35 bg-blue-500/20 text-blue-200"
                        : item.aging === "Due Soon"
                          ? "border-amber-400/40 bg-amber-500/20 text-amber-200"
                          : item.aging === "Overdue 60d+"
                            ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                            : "border-amber-400/40 bg-amber-500/20 text-amber-200";
                return (
                  <tr
                    key={item.id}
                    className="border-b border-white/[.1] last:border-0 hover:bg-white/[.025]"
                  >
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {item.id}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {item.issueDate}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {item.dueDate}
                    </td>
                    <td className="px-2 py-[8px]">
                      <span className="block max-w-[210px] truncate">
                        {item.client} —
                      </span>
                      <span className="block text-white/55">
                        {item.project}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {money(item.amount)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {money(item.paidAmount)}
                    </td>
                    <td className="whitespace-nowrap px-2 py-[8px]">
                      {money(item.balance)}
                    </td>
                    <td className="px-2 py-[8px]">
                      <span
                        className={
                          "whitespace-nowrap rounded-full border px-2 py-1 text-[10px] " +
                          pill
                        }
                      >
                        {item.status === "Draft" ? "Draft" : item.aging}
                      </span>
                    </td>
                    <td className="px-2 py-[8px]">
                      <div className="flex justify-end gap-1.5">
                        <button
                          data-workspace-button="secondary"
                          type="button"
                          onClick={() => setSelected(item)}
                          aria-label={"View " + item.id}
                          title="View invoice"
                          className="grid h-[29px] w-[29px] place-items-center rounded-[6px] border border-white/[.14] text-white/65 hover:bg-white/[.08]"
                        >
                          <InvoiceIcon name="eye" className="h-4 w-4" />
                        </button>
                        <button
                          data-workspace-button="secondary"
                          type="button"
                          onClick={() => sendReminder(item)}
                          aria-label={"Send reminder for " + item.id}
                          title="Send reminder"
                          disabled={item.balance <= 0}
                          className="grid h-[29px] w-[29px] place-items-center rounded-[6px] border border-white/[.14] text-white/65 hover:bg-white/[.08] disabled:opacity-30"
                        >
                          <InvoiceIcon name="send" className="h-4 w-4" />
                        </button>
                        <Link
                          data-workspace-button="secondary"
                          href={
                            "/" + encodeURIComponent(orgSlug) +
                            "/finance/invoices/record-payment?invoiceId=" +
                            encodeURIComponent(item.id)
                          }
                          aria-label={"Record payment for " + item.id}
                          title="Record payment"
                          aria-disabled={item.balance <= 0}
                          className={"grid h-[29px] w-[29px] place-items-center rounded-[6px] border border-white/[.14] " + (item.balance <= 0 ? "pointer-events-none" : "")}
                        >
                          <InvoiceIcon name="payment" className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visible.length && (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-[12px] text-white/50"
                  >
                    No invoices match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[.1] pt-2 text-[11px] text-white/65">
          <span>
            Showing {filtered.length ? (page - 1) * 6 + 1 : 0}–
            {Math.min(page * 6, filtered.length)} of {filtered.length} invoices
          </span>
          <div className="flex gap-1">
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="h-[28px] w-[30px] rounded-[6px] border border-white/[.12] disabled:opacity-30"
            >
              ‹
            </button>
            <button
              data-workspace-button="secondary"
              type="button"
              disabled={page >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              className="h-[28px] w-[30px] rounded-[6px] border border-white/[.12] disabled:opacity-30"
            >
              ›
            </button>
          </div>
        </footer>
      </section>
      {selected && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Invoice details"
            className={panel + " w-full max-w-[500px] p-5"}
          >
            <div className="flex justify-between">
              <div>
                <p className="text-[11px] text-white/55">Invoice details</p>
                <h2 className="text-xl font-semibold">{selected.id}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="text-xl text-white/60"
              >
                ×
              </button>
            </div>
            <dl className="mt-4 space-y-2 text-[12px]">
              {[
                ["Client", selected.client],
                ["Project", selected.project ?? "General"],
                ["Issue Date", selected.issueDate],
                ["Due Date", selected.dueDate],
                ["Original Amount", money(selected.amount)],
                ["Amount Paid", money(selected.paidAmount)],
                ["Balance Due", money(selected.balance)],
                ["Status", selected.aging],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-3 border-b border-white/[.09] pb-2"
                >
                  <dt className="text-white/55">{label}</dt>
                  <dd className="text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}

function Summary({
  title,
  value,
  note,
  badge,
  tone,
}: {
  title: string;
  value: string;
  note: string;
  badge: string;
  tone: string;
}) {
  const styles: Record<string, string> = {
    green: "border-[#42a984] bg-gradient-to-br from-[#124b3b] to-[#15372e]",
    blue: "border-[#4a88c3] bg-gradient-to-br from-[#1a3d63] to-[#182b43]",
    amber: "border-[#ba9038] bg-gradient-to-br from-[#563f13] to-[#392c11]",
    red: "border-[#a65351] bg-gradient-to-br from-[#552b2b] to-[#382020]",
  };
  const badges: Record<string, string> = {
    green: "bg-emerald-500/25 text-emerald-200",
    blue: "bg-blue-500/25 text-blue-200",
    amber: "bg-amber-500/25 text-amber-200",
    red: "bg-rose-500/25 text-rose-200",
  };
  return (
    <article className={"rounded-[10px] border px-3 py-2.5 " + styles[tone]}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium">{title}</span>
        <span className={"rounded-full px-2 py-1 text-[9px] " + badges[tone]}>
          {badge}
        </span>
      </div>
      <strong className="mt-1 block text-[23px] leading-none">{value}</strong>
      <p className="mt-1 text-[11px] text-white/70">{note}</p>
    </article>
  );
}
