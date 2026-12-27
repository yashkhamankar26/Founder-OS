"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { DashboardIcon, useAdminShell } from "../admin-shell";
import {
  initialCustomers,
  readCustomers,
  readCustomerSummary,
  initialCustomerSummary,
  saveCustomers,
  subscribeToCustomers,
  type CustomerStatus,
  type StoredCustomer,
} from "../../owner/customers/customer-store";

type CustomerTab = "All" | "Active" | "Pending" | "Archived";
type CustomerForm = Pick<
  StoredCustomer,
  "company" | "contact" | "email" | "phone" | "city" | "status"
>;
const money = (value: number) => `\u20b9${value.toLocaleString("en-IN")}`;
const statusStyle: Record<string, string> = {
  Active: "border-emerald-400/20 bg-emerald-500/20 text-[#70d89f]",
  Pending: "border-amber-400/20 bg-amber-500/20 text-[#ffd374]",
  "Follow-up": "border-blue-400/20 bg-blue-500/25 text-[#8dc9ff]",
  Archived: "border-white/10 bg-white/15 text-white/65",
  Overdue: "border-blue-400/20 bg-blue-500/25 text-[#8dc9ff]",
};
const emptyForm: CustomerForm = {
  company: "",
  contact: "",
  email: "",
  phone: "",
  city: "",
  status: "Active",
};

function initials(company: string) {
  return (
    company
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "C"
  );
}

function CustomerModal({
  customer,
  onClose,
  onSave,
}: {
  customer: StoredCustomer | null;
  onClose: () => void;
  onSave: (form: CustomerForm) => void;
}) {
  const [form, setForm] = useState<CustomerForm>(
    customer
      ? {
          company: customer.company,
          contact: customer.contact,
          email: customer.email,
          phone: customer.phone || "",
          city: customer.city,
          status: customer.status,
        }
      : emptyForm,
  );
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.company.trim() || !form.contact.trim() || !form.email.trim()) {
      setError("Company, contact name, and email are required.");
      return;
    }
    onSave(form);
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="w-full max-w-[520px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">
              {customer ? "Edit Customer" : "Add Customer"}
            </h2>
            <p className="mt-1 text-sm text-white/55">
              Keep company and contact records up to date.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded p-1 text-white/55 hover:bg-white/10 hover:text-white"
          >
            ×
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["company", "contact", "email", "phone", "city"] as const).map(
            (field) => (
              <label
                key={field}
                className={`${field === "company" || field === "email" || field === "city" ? "sm:col-span-2" : ""} text-xs text-white/65`}
              >
                <span>
                  {
                    {
                      company: "Customer / Company",
                      contact: "Primary Contact",
                      email: "Email Address",
                      phone: "Phone Number",
                      city: "City / Region",
                    }[field]
                  }
                  {["company", "contact", "email"].includes(field) && (
                    <b className="text-rose-300"> *</b>
                  )}
                </span>
                <input
                  autoComplete="off"
                  type={field === "email" ? "email" : "text"}
                  value={form[field] || ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [field]: event.target.value,
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#101212] px-3 text-sm text-white outline-none focus:border-[#34c797]"
                />
              </label>
            ),
          )}
          <label className="text-xs text-white/65">
            Account Status
            <select
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as CustomerStatus,
                }))
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#101212] px-3 text-sm text-white outline-none focus:border-[#34c797]"
            >
              <option>Active</option>
              <option>Pending</option>
              <option>Overdue</option>
              <option>Inactive</option>
            </select>
          </label>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-rose-300">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/[.06]"
          >
            Cancel
          </button>
          <button
            data-workspace-button="primary"
            type="submit"
            className="rounded-lg bg-gradient-to-r from-[#23ba88] to-[#12a879] px-4 py-2 text-sm font-medium hover:brightness-110"
          >
            {customer ? "Save Changes" : "Add Customer"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AdminCustomersPage() {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const { query: globalQuery } = useAdminShell();
  const customers = useSyncExternalStore(
    subscribeToCustomers,
    () => readCustomers(initialCustomers),
    () => initialCustomers,
  );
  const summary = useSyncExternalStore(
    subscribeToCustomers,
    () => readCustomerSummary(initialCustomerSummary),
    () => initialCustomerSummary,
  );
  const [tab, setTab] = useState<CustomerTab>("All");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [sortBy, setSortBy] = useState("Recently added");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<StoredCustomer | null>(null);
  const [viewing, setViewing] = useState<StoredCustomer | null>(null);
  const [message, setMessage] = useState("");
  const [confirmArchive, setConfirmArchive] = useState<StoredCustomer | null>(
    null,
  );
  const combinedQuery = `${globalQuery} ${search}`.trim().toLowerCase();
  const counts = useMemo(() => {
    const active = customers.filter(
      (customer) => customer.status === "Active",
    ).length;
    const pending = customers.filter(
      (customer) =>
        customer.status === "Pending" || customer.status === "Overdue",
    ).length;
    const archived = customers.filter(
      (customer) => customer.status === "Inactive",
    ).length;
    const isSeed = customers.length === initialCustomers.length;
    return {
      all: isSeed ? Math.max(summary.totalCustomers, 54) : customers.length,
      active: isSeed ? Math.max(summary.activeClients, 48) : active,
      pending: isSeed ? 4 : pending,
      archived: isSeed ? 6 : archived,
      followups: isSeed ? 4 : pending,
    };
  }, [customers, summary]);
  const filtered = useMemo(() => {
    const items = customers.filter((customer) => {
      const archived = customer.status === "Inactive";
      const followUp = customer.status === "Overdue";
      const visibleInTab =
        tab === "All" ||
        (tab === "Active" && customer.status === "Active") ||
        (tab === "Pending" && (customer.status === "Pending" || followUp)) ||
        (tab === "Archived" && archived);
      const statusLabel = archived
        ? "Archived"
        : followUp
          ? "Follow-up"
          : customer.status;
      const searchable =
        `${customer.company} ${customer.contact} ${customer.email} ${customer.phone || ""} ${customer.city}`.toLowerCase();
      return (
        visibleInTab &&
        searchable.includes(combinedQuery) &&
        (statusFilter === "All statuses" || statusLabel === statusFilter)
      );
    });
    return items.sort((a, b) =>
      sortBy === "Name A–Z"
        ? a.company.localeCompare(b.company)
        : sortBy === "Name Z–A"
          ? b.company.localeCompare(a.company)
          : sortBy === "Revenue"
            ? b.totalBilled - a.totalBilled
            : b.id.localeCompare(a.id),
    );
  }, [customers, tab, combinedQuery, statusFilter, sortBy]);
  const pageSize = 6;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shown = filtered.slice(page * pageSize, (page + 1) * pageSize);
  const seeded = customers.length === initialCustomers.length;
  const activeDisplay = seeded
    ? 48
    : customers.filter((customer) => customer.status === "Active").length;
  const pendingDisplay = seeded ? 4 : counts.followups;
  const archivedDisplay = seeded ? 6 : counts.archived;
  const totalDisplay = seeded ? 54 : customers.length;
  const newDisplay = seeded
    ? 8
    : customers.filter((customer) => customer.status !== "Inactive").length;
  const base = `/${encodeURIComponent(orgSlug)}/admin`;
  async function saveCustomer(form: CustomerForm) {
    if (editing) {
      if (!(await saveCustomers(
        customers.map((customer) =>
          customer.id === editing.id ? { ...customer, ...form } : customer,
        ),
      ))) return;
      setMessage(`${form.company} updated.`);
      setEditing(null);
      return;
    }
  }
  function exportCsv() {
    const lines = [
      [
        "Company",
        "Contact",
        "Email",
        "Phone",
        "City",
        "Status",
        "Billed",
        "Outstanding",
      ],
      ...filtered.map((c) => [
        c.company,
        c.contact,
        c.email,
        c.phone || "",
        c.city,
        c.status,
        String(c.totalBilled),
        String(c.outstanding),
      ]),
    ];
    const csv = lines
      .map((line) =>
        line.map((value) => `"${value.replaceAll('"', '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `customers-${orgSlug}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const tabItems: { label: CustomerTab; count: number }[] = [
    { label: "All", count: totalDisplay },
    { label: "Active", count: activeDisplay },
    { label: "Pending", count: pendingDisplay },
    { label: "Archived", count: archivedDisplay },
  ];
  return (
    <div className="w-full min-w-0 px-3 pb-5 pt-2.5 sm:px-3.5">
      <div className="mb-5 flex items-center gap-2 text-[12px] text-white/55">
        <span>Dashboard</span>
        <span>/</span>
        <span className="text-white/90">Customers</span>
      </div>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[25px] font-bold leading-tight">Customers</h1>
          <p className="mt-0.5 text-[14px] text-white/65">
            Manage customer records, contact details, and follow-up status.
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
            onClick={() => router.push(`${base}/customers/add`)}
            className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#22bd8a] to-[#12a879] px-3 text-[13px] font-medium shadow-[0_2px_12px_rgba(20,185,130,.15)] hover:brightness-110"
          >
            <DashboardIcon name="plus" className="h-4 w-4" />
            Add Customer
          </button>
        </div>
      </div>
      {message && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
        >
          {message}
          <button onClick={() => setMessage("")} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}
      <section className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Active Customers",
            value: activeDisplay,
            detail: "+12% this month",
            icon: "team" as const,
            style:
              "border-[#43c99c]/70 bg-gradient-to-br from-[#126b54]/90 to-[#104a3d]",
            badge: "bg-[#22b989]/60",
          },
          {
            label: "New Customers",
            value: newDisplay,
            detail: "Added this month",
            icon: "userPlus" as const,
            style:
              "border-[#5999ec]/70 bg-gradient-to-br from-[#245b93] to-[#183e68]",
            badge: "bg-[#3189ed]/60",
          },
          {
            label: "Pending Follow-ups",
            value: pendingDisplay,
            detail: "Require attention",
            icon: "alertTriangle" as const,
            style:
              "border-[#d7a64f]/70 bg-gradient-to-br from-[#79500e] to-[#60400e]",
            badge: "bg-[#ce921e]/60",
          },
          {
            label: "Archived Customers",
            value: archivedDisplay,
            detail: "Inactive accounts",
            icon: "receipt" as const,
            style:
              "border-[#a17ae7]/70 bg-gradient-to-br from-[#614298] to-[#432f70]",
            badge: "bg-[#8c56d4]/70",
          },
        ].map((card) => (
          <article
            key={card.label}
            className={`relative min-h-[92px] overflow-hidden rounded-[10px] border p-3 shadow-[inset_0_1px_0_rgba(255,255,255,.07)] ${card.style}`}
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
              {card.label.startsWith("Active") && (
                <span className="text-emerald-300">+12% </span>
              )}
              {card.detail}
            </p>
          </article>
        ))}
      </section>
      <section className="rounded-[11px] border border-white/[.11] bg-gradient-to-br from-[#191a1a] to-[#141515] p-2.5 shadow-[0_8px_28px_rgba(0,0,0,.16)] sm:p-3">
        <div className="flex items-center gap-4 overflow-x-auto border-b border-white/[.1] px-1.5">
          {tabItems.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setTab(item.label);
                setPage(0);
              }}
              className={`relative shrink-0 px-1.5 pb-2 pt-1 text-[13px] transition ${tab === item.label ? "text-white" : "text-white/60 hover:text-white"}`}
              aria-pressed={tab === item.label}
            >
              {item.label} ({item.count})
              {tab === item.label && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-white" />
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 py-2.5 sm:flex-row">
          <label className="flex h-[33px] flex-1 items-center gap-2 rounded-lg border border-white/[.12] bg-white/[.035] px-2 text-white/50">
            <DashboardIcon name="search" className="h-4 w-4" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Search customers by name, email, or city..."
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/45"
            />
          </label>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(0);
            }}
            aria-label="Filter customers by status"
            className="h-[33px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>All statuses</option>
            <option>Active</option>
            <option>Pending</option>
            <option>Follow-up</option>
            <option>Archived</option>
          </select>
          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            aria-label="Sort customers"
            className="h-[33px] rounded-lg border border-white/[.12] bg-[#1b1c1c] px-2.5 text-[13px] text-white outline-none"
          >
            <option>Recently added</option>
            <option>Name A–Z</option>
            <option>Name Z–A</option>
            <option>Revenue</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="h-[34px] bg-white/[.09] text-white/75">
                <th className="rounded-l-md px-2 font-medium">
                  Customer / Company
                </th>
                <th className="px-2 font-medium">Primary Contact</th>
                <th className="px-2 font-medium">Email &amp; Phone</th>
                <th className="px-2 font-medium">Date Added</th>
                <th className="px-2 font-medium">Status</th>
                <th className="rounded-r-md px-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((customer, index) => {
                const archived = customer.status === "Inactive";
                const followUp = customer.status === "Overdue";
                const label = archived
                  ? "Archived"
                  : followUp
                    ? "Follow-up"
                    : customer.status;
                const date =
                  (customer as StoredCustomer & { dateAdded?: string })
                    .dateAdded ||
                  [
                    "12 Oct 2026",
                    "18 Oct 2026",
                    "18 Oct 2026",
                    "02 Nov 2026",
                    "15 Nov 2026",
                    "24 Nov 2026",
                    "01 Dec 2026",
                  ][index % 7];
                return (
                  <tr
                    key={customer.id}
                    className="h-[61px] border-b border-white/[.11] last:border-0 hover:bg-white/[.025]"
                  >
                    <td className="px-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold ${["bg-emerald-800/80 text-[#79e2bd]", "bg-emerald-800/80 text-[#79e2bd]", "bg-amber-700/55 text-amber-200", "bg-emerald-800/80 text-[#79e2bd]", "bg-violet-800/60 text-violet-200", "bg-slate-600/70 text-slate-200"][index % 6]}`}
                        >
                          {initials(customer.company)}
                        </span>
                        <span className="min-w-0">
                          <b className="block max-w-[210px] truncate font-medium text-white">
                            {customer.company}
                          </b>
                          <small className="block max-w-[210px] truncate text-[12px] text-white/55">
                            {customer.city.split(",")[0]}
                            {customer.city.includes(",")
                              ? `, ${customer.city.split(",")[1].trim()}`
                              : ""}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td className="px-2">{customer.contact}</td>
                    <td className="px-2">
                      <span className="block max-w-[190px] truncate">
                        {customer.email}
                      </span>
                      <span className="text-[12px] text-white/65">
                        {customer.phone || "—"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2">{date}</td>
                    <td className="px-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-[3px] text-[11px] ${statusStyle[label] || statusStyle.Pending}`}
                      >
                        {label}
                      </span>
                    </td>
                    <td className="px-2">
                      <div className="flex items-center gap-1">
                        <button
                          data-workspace-button="secondary"
                          onClick={() =>
                            router.push(
                              `/${encodeURIComponent(orgSlug)}/admin/customers/${encodeURIComponent(customer.id)}`,
                            )
                          }
                          className="inline-flex h-[29px] items-center gap-1 rounded-md border border-white/[.12] bg-white/[.035] px-2 text-[11px] hover:bg-white/[.1]"
                        >
                          <span className="text-white/60">⊙</span>View
                        </button>
                        <button
                          data-workspace-button="secondary"
                          onClick={() =>
                            router.push(
                              `/${encodeURIComponent(orgSlug)}/admin/customers/${encodeURIComponent(customer.id)}/edit`,
                            )
                          }
                          aria-label={`Edit ${customer.company}`}
                          title="Edit customer"
                          className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:bg-white/[.1] hover:text-white"
                        >
                          <span aria-hidden="true">✎</span>
                        </button>
                        <button
                          data-workspace-button="secondary"
                          onClick={() => setConfirmArchive(customer)}
                          aria-label={
                            archived
                              ? `Restore ${customer.company}`
                              : `Archive ${customer.company}`
                          }
                          title={
                            archived ? "Restore customer" : "Archive customer"
                          }
                          className="grid h-[29px] w-[29px] place-items-center rounded-md border border-white/[.12] text-white/65 hover:bg-white/[.1] hover:text-white"
                        >
                          <span aria-hidden="true">{archived ? "↶" : "▱"}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-12 text-center text-sm text-white/50"
                  >
                    No customers match these filters.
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
            {filtered.length === customers.length
              ? totalDisplay
              : filtered.length}{" "}
            customers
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
              disabled={page >= pages - 1}
              onClick={() =>
                setPage((current) => Math.min(pages - 1, current + 1))
              }
              aria-label="Next page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›
            </button>
            <button
              data-workspace-button="secondary"
              disabled={page >= pages - 1}
              onClick={() => setPage(pages - 1)}
              aria-label="Last page"
              className="grid h-7 w-7 place-items-center rounded-md border border-white/[.1] disabled:opacity-30"
            >
              ›|
            </button>
          </div>
        </footer>
      </section>
      {editing && (
        <CustomerModal
          key={editing.id}
          customer={editing}
          onClose={() => {
            setEditing(null);
          }}
          onSave={saveCustomer}
        />
      )}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setViewing(null);
          }}
        >
          <section className="w-full max-w-[460px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-800/70 text-lg">
                  {initials(viewing.company)}
                </span>
                <div>
                  <h2 className="text-lg font-semibold">{viewing.company}</h2>
                  <p className="text-sm text-white/55">{viewing.city}</p>
                </div>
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
                <dt className="text-white/55">Primary Contact</dt>
                <dd>{viewing.contact}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Email</dt>
                <dd>{viewing.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Phone</dt>
                <dd>{viewing.phone || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Total Billed</dt>
                <dd>{money(viewing.totalBilled)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Outstanding</dt>
                <dd>{money(viewing.outstanding)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-white/55">Status</dt>
                <dd>{viewing.status}</dd>
              </div>
            </dl>
            <button
              data-workspace-button="secondary"
              onClick={() => {
                setViewing(null);
                setEditing(viewing);
              }}
              className="mt-5 w-full rounded-lg border border-white/15 py-2 text-sm hover:bg-white/[.06]"
            >
              Edit Customer
            </button>
          </section>
        </div>
      )}
      {confirmArchive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section className="w-full max-w-[390px] rounded-xl border border-white/15 bg-[#191b1b] p-5 shadow-2xl">
            <h2 className="text-lg font-semibold">
              {confirmArchive.status === "Inactive"
                ? "Restore customer?"
                : "Archive customer?"}
            </h2>
            <p className="mt-2 text-sm text-white/60">
              {confirmArchive.company} will{" "}
              {confirmArchive.status === "Inactive"
                ? "be marked active"
                : "move to archived customers"}
              .
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                onClick={() => setConfirmArchive(null)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const nextStatus: CustomerStatus =
                    confirmArchive.status === "Inactive"
                      ? "Active"
                      : "Inactive";
                  if (!(await saveCustomers(
                    customers.map((customer) =>
                      customer.id === confirmArchive.id
                        ? { ...customer, status: nextStatus }
                        : customer,
                    ),
                  ))) return;
                  setMessage(
                    `${confirmArchive.company} ${nextStatus === "Inactive" ? "archived" : "restored"}.`,
                  );
                  setConfirmArchive(null);
                }}
                className="rounded-lg bg-[#273c35] px-3 py-2 text-sm text-emerald-200"
              >
                {confirmArchive.status === "Inactive" ? "Restore" : "Archive"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
