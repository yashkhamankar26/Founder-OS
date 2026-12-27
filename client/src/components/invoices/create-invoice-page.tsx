"use client";

import { readWorkspaceStorage, saveWorkspaceStorage, removeWorkspaceStorage } from "@/lib/workspace-state";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { readCustomers, subscribeToCustomers, type StoredCustomer } from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";
import { currentDate } from "@/lib/workspace-finance";
import {
  readInvoices,

  saveInvoices,
  subscribeToInvoices,
  type StoredInvoice,
} from "@/app/(workspace)/[orgSlug]/owner/invoices/invoice-store";

type InvoiceLine = {
  description: string;
  hsn: string;
  quantity: number;
  rate: number;
  gst: number;
};
type Client = { name: string; gstin: string; email: string; address: string };

const noCustomers: StoredCustomer[] = [];
const emptyClient: Client = { name: "", gstin: "", email: "", address: "" };
const emptyInvoices: StoredInvoice[] = [];
const initialLines: InvoiceLine[] = [
  {
    description: "",
    hsn: "",
    quantity: 1,
    rate: 0,
    gst: 0,
  },
];
const field =
  "h-[38px] w-full rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-[13px] text-white outline-none transition placeholder:text-white/35 focus:border-[#22c58b]";
const label = "block text-[12px] font-medium text-white/70";
const formatINR = (amount: number) =>
  `₹${Math.round(amount).toLocaleString("en-IN")}`;

function Toggle({
  checked,
  onChange,
  label: accessibleLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={accessibleLabel}
      onClick={() => onChange(!checked)}
      className={`relative h-[22px] w-[40px] shrink-0 cursor-pointer rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22c58b] focus-visible:ring-offset-2 focus-visible:ring-offset-[#171818] ${checked ? "bg-[#20ad83]" : "bg-white/20"}`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all ${checked ? "left-[21px]" : "left-[3px]"}`}
      />
    </button>
  );
}

function SelectChevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/75"
    >
      <path
        d="m5.5 7.5 4.5 4.5 4.5-4.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingRow({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-[39px] grid-cols-1 items-center gap-x-3 gap-y-2 min-[400px]:grid-cols-[100px_minmax(0,1fr)]">
      <span className="whitespace-nowrap text-[13px] text-white/75">{title}</span>
      {children}
    </div>
  );
}

export default function CreateInvoicePage({
  invoiceId,
  workspaceRole = "owner",
}: {
  invoiceId?: string;
  workspaceRole?: "owner" | "finance";
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invoicePath = `/${encodeURIComponent(orgSlug)}/${workspaceRole}/invoices`;
  const customers = useSyncExternalStore(subscribeToCustomers, readCustomers, () => noCustomers);
  const clients: Client[] = customers.filter((customer) => customer.status !== "Inactive").map((customer) => ({
    name: customer.company, gstin: customer.gstin ?? "", email: customer.email, address: customer.billingAddress || customer.city,
  }));
  const requestedClient = searchParams.get("customer");
  const [clientName, setClientName] = useState(() => clients.find((client) => client.name === requestedClient)?.name || clients[0]?.name || "");
  const [issueDate, setIssueDate] = useState(currentDate);
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return new Intl.DateTimeFormat("sv-SE").format(date);
  });
  const [lines, setLines] = useState(initialLines);
  const [notes, setNotes] = useState("");
  const [currencyEnabled, setCurrencyEnabled] = useState(true);
  const [currency, setCurrency] = useState("INR");
  const [taxType, setTaxType] = useState("GST (CGST + SGST 18%)");
  const [paymentTerms, setPaymentTerms] = useState("Net 30 Days");
  const [autoReminders, setAutoReminders] = useState(true);
  const [error, setError] = useState("");
  const [editingInvoice, setEditingInvoice] = useState<StoredInvoice | null>(null);
  const invoices = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoices(emptyInvoices),
    () => emptyInvoices,
  );

  useEffect(() => {
    if (!invoiceId) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
    const existing = readInvoices([]).find((invoice) => invoice.id === invoiceId);
    if (!existing) {
      setError(`Invoice ${invoiceId} could not be found in this workspace.`);
      return;
    }
    setEditingInvoice(existing);
    setClientName(existing.client);
    setIssueDate(existing.issueDate);
    setDueDate(existing.dueDate);

    let detail: Record<string, unknown> | null = null;
    try {
      const raw = readWorkspaceStorage(`founder-os-invoice-detail:${invoiceId}`);
      if (raw) detail = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      detail = null;
    }
    const savedLines = existing.details?.lines ?? (Array.isArray(detail?.items)
      ? (detail.items as { description: string; hsn: string; quantity: number; rate: number; gst: number }[]).map((line) => ({
          ...line,
          gst: line.rate > 0 ? Math.round((line.gst / line.rate) * 100) : 0,
        }))
      : null);
    if (savedLines?.length) setLines(savedLines);
    else if (invoiceId === "INV-1039") {
      setLines([
        { description: "POS Inventory Sync License", hsn: "998313", quantity: 1, rate: 50000, gst: 18 },
        { description: "Custom ERP Connector Setup", hsn: "998314", quantity: 1, rate: 26271, gst: 18 },
      ]);
    } else {
      setLines([{ description: "Business Consulting Services", hsn: "998313", quantity: 1, rate: Math.round(existing.amount / 1.18), gst: 18 }]);
    }
    const settings = existing.details;
    if (settings) {
      setNotes(settings.notes);
      setTaxType(settings.taxType);
      setPaymentTerms(settings.paymentTerms);
      setAutoReminders(settings.autoReminders);
      setCurrency(settings.currency);
      setCurrencyEnabled(settings.currencyEnabled);
    } else if (typeof detail?.notes === "string") setNotes(detail.notes);
    });
    return () => { active = false; };
  }, [invoiceId]);

  const invoiceNumber = invoiceId
    ? Number(invoiceId.replace("INV-", ""))
    : Math.max(
        1042,
        ...invoices.map(
          (invoice) => Number(invoice.id.replace("INV-", "")) || 0,
        ),
      ) + 1;

  const selectedClient =
    clients.find((item) => item.name === clientName) ?? emptyClient;
  const taxRate = taxType.includes("18%")
    ? 18
    : taxType.includes("12%")
      ? 12
      : taxType.includes("5%")
        ? 5
        : 0;
  const taxable = lines.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.rate),
    0,
  );
  const totalGst = lines.reduce(
    (sum, item) =>
      sum +
      (Math.max(0, item.quantity) *
        Math.max(0, item.rate) *
        (taxType === "No GST" ? 0 : Math.min(item.gst, taxRate))) /
        100,
    0,
  );
  const total = taxable + totalGst;
  const cgst = taxType.startsWith("GST (CGST") ? totalGst / 2 : totalGst;
  const sgst = taxType.startsWith("GST (CGST") ? totalGst / 2 : 0;

  function updateLine(
    index: number,
    fieldName: keyof InvoiceLine,
    value: string,
  ) {
    setLines((current) =>
      current.map((line, currentIndex) =>
        currentIndex === index
          ? {
              ...line,
              [fieldName]:
                fieldName === "description" || fieldName === "hsn"
                  ? value
                  : Number(value) || 0,
            }
          : line,
      ),
    );
  }

  async function submitInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invoiceId && !editingInvoice) {
      setError(`Invoice ${invoiceId} could not be found in this workspace.`);
      return;
    }
    if (
      !clientName ||
      (!editingInvoice && !selectedClient.name) ||
      !issueDate ||
      !dueDate ||
      dueDate < issueDate ||
      total <= 0 ||
      lines.some((item) => !item.description.trim() || item.quantity <= 0)
    ) {
      setError(
        "Complete the client and dates, and make sure every line item has a description, quantity, and amount.",
      );
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const requestedStatus =
      submitter instanceof HTMLButtonElement ? submitter.value : "";
    const status =
      requestedStatus === "Paid" ||
      requestedStatus === "Overdue" ||
      requestedStatus === "Pending" ||
      requestedStatus === "Draft"
        ? requestedStatus
        : editingInvoice?.status ?? "Draft";
    try {
      const current = readInvoices([]);
      const nextId = editingInvoice?.id ?? `INV-${Math.max(1042, ...current.map((invoice) => Number(invoice.id.replace("INV-", "")) || 0)) + 1}`;
      const invoice: StoredInvoice = {
        id: nextId,
        client: clientName,
        issueDate,
        dueDate,
        amount: Math.round(total * 100) / 100,
        status,
        details: { lines, notes, taxType, paymentTerms, autoReminders, currency, currencyEnabled },
      };
      const previous = editingInvoice ?? undefined;
      const saveInvoice = saveInvoices(previous
        ? current.map((item) => item.id === invoice.id ? invoice : item)
        : [invoice, ...current]);

      const detailKey = `founder-os-invoice-detail:${invoice.id}`;
      const oldDetail = (() => {
        try { return JSON.parse(readWorkspaceStorage(detailKey) ?? "null") as Record<string, unknown> | null; }
        catch { return null; }
      })();
      const saveDetail = saveWorkspaceStorage(detailKey, JSON.stringify({
        ...(oldDetail ?? {}),
        id: invoice.id,
        client: clientName,
        email: selectedClient.email,
        gstin: selectedClient.gstin,
        address: selectedClient.address,
        issueDate,
        dueDate,
        total: invoice.amount,
        paid: invoice.status === "Paid"
          ? typeof oldDetail?.paid === "number" ? oldDetail.paid : invoice.amount
          : 0,
        status: invoice.status,
        paymentMethod: typeof oldDetail?.paymentMethod === "string" ? oldDetail.paymentMethod : "Not received",
        paidDate: typeof oldDetail?.paidDate === "string" ? oldDetail.paidDate : "",
        items: lines.map((line) => ({ ...line, gst: Math.round(line.quantity * line.rate * line.gst / 100) })),
        notes,
        timeline: oldDetail?.timeline ?? [{ title: `Invoice #${invoice.id} created`, detail: issueDate, tone: "gray" }],
      }));
      if (!(await saveInvoice) || !(await saveDetail)) return;
      window.dispatchEvent(new Event("founder-os-invoice-detail-change"));
      router.push(editingInvoice ? `${invoicePath}/${invoice.id}` : invoicePath);
    } catch {
      setError(
        "This invoice could not be saved. Try again.",
      );
    }
  }

  async function deleteDraft() {
    if (!editingInvoice || editingInvoice.status !== "Draft") return;
    const current = readInvoices([]);
    const saveInvoice = saveInvoices(current.filter((item) => item.id !== editingInvoice.id));
    const removeDetail = removeWorkspaceStorage(`founder-os-invoice-detail:${editingInvoice.id}`);
    if (!(await saveInvoice) || !(await removeDetail)) return;
    router.push(invoicePath);
  }

  const headerActions = (
    <>
      {editingInvoice?.status === "Draft" && <button type="button" onClick={deleteDraft} className="h-[34px] rounded-[7px] border border-[#b65c57]/60 bg-[#351f1f] px-3 text-[12px] text-[#e5827c] transition hover:bg-[#512624]">Delete Draft</button>}
      <button
        data-workspace-button="secondary"
        form="create-invoice-form"
        type="submit"
        value={editingInvoice?.status ?? "Draft"}
        className="h-[34px] rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] text-white/85 transition hover:bg-white/[0.06]"
      >
        {editingInvoice ? "Save Changes" : "Save as Draft"}
      </button>
      <button
        data-workspace-button="primary"
        form="create-invoice-form"
        type="submit"
        value="Pending"
        className="h-[34px] rounded-[7px] bg-[#20ad83] px-3 text-[12px] font-medium text-white transition hover:bg-[#2cc995]"
      >
        {editingInvoice ? "Save & Send Invoice" : "Send Invoice"}
      </button>
    </>
  );

  return (
    <OwnerWorkspacePage
      activePage="Invoices"
      showNavbar={workspaceRole === "owner"}
      breadcrumbExtra={editingInvoice ? `#${editingInvoice.id} / Edit` : "Create Invoice"}
      title={
        <span className="flex flex-wrap items-center gap-2">
          <Link
            data-workspace-button="secondary"
            href={invoicePath}
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] font-normal text-white/85 transition hover:bg-white/[0.06]"
          >
            <span aria-hidden="true">←</span>
            Back to Invoices
          </Link>{" "}
          {editingInvoice ? `Edit Invoice #${editingInvoice.id}` : "Create Invoice"}{" "}
          <span className="rounded-full bg-[#49371a] px-2 py-1 text-[11px] font-medium text-[#f3c36e]">
            {editingInvoice?.status ?? "Draft"}
          </span>
        </span>
      }
      description={editingInvoice ? "Modify line items, GST rates, or payment terms before sending to the client." : "Generate and send a GST-compliant tax invoice to your customer."}
      actions={headerActions}
      contentClassName={workspaceRole === "owner" ? "min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[20px] lg:py-[7px]" : "min-h-full min-w-0 bg-[#080909] px-3 py-3 text-white sm:px-4 lg:px-[14px]"}
    >
      {workspaceRole === "finance" && (
        <>
          <p className="mb-2 text-[12px] text-white/60">
            <Link href={`/${encodeURIComponent(orgSlug)}/finance/dashboard`} className="text-emerald-300 hover:text-emerald-200">Finance Dashboard</Link>
            &nbsp; / &nbsp;<Link href={invoicePath} className="hover:text-white">Invoices &amp; Receivables</Link>
            &nbsp; / &nbsp;<span className="text-white">Create Invoice</span>
          </p>
          <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <Link data-workspace-button="secondary" href={invoicePath} className="mb-2 inline-flex h-[32px] items-center gap-2 rounded-[7px] border border-white/[.13] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[.07]">←&nbsp; Back to Invoices</Link>
              <h1 className="text-[23px] font-bold">Create Invoice <span className="rounded-full bg-[#49371a] px-2 py-1 text-[11px] font-medium text-[#f3c36e]">Draft</span></h1>
              <p className="mt-1 text-[13px] text-white/65">Generate and send a GST-compliant tax invoice to your customer.</p>
            </div>
            <div className="flex flex-wrap gap-2">{headerActions}</div>
          </header>
        </>
      )}
      <form
        id="create-invoice-form"
        onSubmit={submitInvoice}
        className="grid items-start gap-[14px] xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.65fr)]"
      >
        <section className="min-w-0 rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.2)] sm:p-[17px]">
          <h2 className="text-[17px] font-semibold">
            Invoice Details &amp; Line Items
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <label className={label}>
              Invoice Number
              <input
                readOnly
                value={`#INV-${invoiceNumber}`}
                className={`${field} mt-[5px]`}
              />
            </label>
            <label className={label}>
              Client
              <div className="relative mt-[5px]">
                <select
                  value={clientName}
                  onChange={(event) => setClientName(event.target.value)}
                  className={`${field} appearance-none pr-8`}
                >
                  {clients.map((item) => (
                    <option key={item.name}>{item.name}</option>
                  ))}
                </select>
                <SelectChevron />
              </div>
            </label>
            <label className={label}>
              Issue Date
              <input
                required
                type="date"
                value={issueDate}
                onChange={(event) => setIssueDate(event.target.value)}
                className={`${field} mt-[5px]`}
              />
            </label>
            <label className={label}>
              Due Date
              <input
                required
                type="date"
                min={issueDate}
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className={`${field} mt-[5px]`}
              />
            </label>
          </div>
          <div className="mt-3 rounded-[8px] border border-white/[0.08] bg-white/[0.04] px-3 py-[9px] text-[12px] text-white/70">
            GSTIN: {selectedClient.gstin}{" "}
            <span className="text-white/35">•</span> {selectedClient.email}{" "}
            <span className="text-white/35">•</span> {selectedClient.address}
          </div>

          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[690px]">
              <div className="grid grid-cols-[minmax(190px,1fr)_90px_58px_90px_70px_100px] gap-2 rounded-t-[8px] bg-white/[0.07] px-2 py-[9px] text-[11px] text-white/55">
                <span>Description</span>
                <span>HSN/SAC</span>
                <span>Qty</span>
                <span>Rate (₹)</span>
                <span>GST (%)</span>
                <span className="text-right">Amount (₹)</span>
              </div>
              {lines.map((line, index) => {
                const lineTotal =
                  line.quantity *
                  line.rate *
                  (1 +
                    (taxType === "No GST" ? 0 : Math.min(line.gst, taxRate)) /
                      100);
                return (
                  <div
                    key={index}
                    className="grid grid-cols-[minmax(190px,1fr)_90px_58px_90px_70px_100px] items-center gap-2 border-b border-white/[0.07] px-1 py-[6px]"
                  >
                    <input
                      aria-label={`Line ${index + 1} description`}
                      value={line.description}
                      onChange={(event) =>
                        updateLine(index, "description", event.target.value)
                      }
                      placeholder="Service or product"
                      className={`${field} h-[36px]`}
                    />
                    <input
                      aria-label={`Line ${index + 1} HSN/SAC`}
                      value={line.hsn}
                      onChange={(event) =>
                        updateLine(index, "hsn", event.target.value)
                      }
                      className={`${field} h-[36px]`}
                    />
                    <input
                      aria-label={`Line ${index + 1} quantity`}
                      type="number"
                      min="1"
                      value={line.quantity}
                      onChange={(event) =>
                        updateLine(index, "quantity", event.target.value)
                      }
                      className={`${field} h-[36px] px-2`}
                    />
                    <input
                      aria-label={`Line ${index + 1} rate`}
                      type="number"
                      min="0"
                      value={line.rate}
                      onChange={(event) =>
                        updateLine(index, "rate", event.target.value)
                      }
                      className={`${field} h-[36px] px-2`}
                    />
                    <div className="relative min-w-0">
                      <select
                        aria-label={`Line ${index + 1} GST rate`}
                        value={line.gst}
                        onChange={(event) =>
                          updateLine(index, "gst", event.target.value)
                        }
                        className={`${field} h-[36px] appearance-none px-2 pr-7`}
                      >
                        <option value={18}>18%</option>
                        <option value={12}>12%</option>
                        <option value={5}>5%</option>
                        <option value={0}>0%</option>
                      </select>
                      <SelectChevron />
                    </div>
                    <span className="pr-1 text-right text-[12px] text-white/85">
                      {formatINR(lineTotal)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={() =>
              setLines((current) => [
                ...current,
                {
                  description: "",
                  hsn: "",
                  quantity: 1,
                  rate: 0,
                  gst: taxRate,
                },
              ])
            }
            className="mt-3 flex h-[36px] w-full items-center justify-center rounded-[7px] border border-dashed border-white/[0.16] text-[12px] text-white/70 transition hover:border-[#20ad83]/60 hover:text-white"
          >
            ＋ Add Line Item
          </button>

          <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(210px,0.75fr)]">
            <label className={`${label} text-[13px]`}>
              Notes &amp; Payment Terms
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={4}
                className="mt-2 w-full resize-y rounded-[8px] border border-white/[0.12] bg-[#191a1a] p-3 text-[12px] leading-5 text-white/80 outline-none focus:border-[#22c58b]"
              />
            </label>
            <div className="space-y-2 self-start text-[12px]">
              <div className="flex justify-between text-white/65">
                <span>Subtotal</span>
                <span>{formatINR(taxable)}</span>
              </div>
              {taxType.startsWith("GST (CGST") ? (
                <>
                  <div className="flex justify-between text-white/65">
                    <span>CGST ({taxRate / 2}%)</span>
                    <span>{formatINR(cgst)}</span>
                  </div>
                  <div className="flex justify-between text-white/65">
                    <span>SGST ({taxRate / 2}%)</span>
                    <span>{formatINR(sgst)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-white/65">
                  <span>IGST ({taxRate}%)</span>
                  <span>{formatINR(totalGst)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/[0.1] pt-2 text-[15px] font-bold">
                <span>Grand Total</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-md border border-red-400/20 bg-red-400/10 px-3 py-2 text-[12px] text-red-200"
            >
              {error}
            </p>
          )}
        </section>

        <aside className="grid gap-[14px]">
          <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
            <h2 className="text-[17px] font-semibold">
              Invoice Settings &amp; Payment
            </h2>
            <div className="mt-4 space-y-2">
              <SettingRow title="Currency">
                <div className="flex min-w-0 items-center justify-end gap-3">
                  <Toggle
                    checked={currencyEnabled}
                    onChange={setCurrencyEnabled}
                    label="Enable invoice currency"
                  />
                  <div className="relative w-[112px] shrink-0">
                    <select
                      disabled={!currencyEnabled}
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                      className={`${field} h-[34px] w-full appearance-none px-2 pr-8 disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                    <SelectChevron />
                  </div>
                </div>
              </SettingRow>
              <SettingRow title="Tax Type">
                <div className="relative min-w-0">
                  <select
                    value={taxType}
                    onChange={(event) => setTaxType(event.target.value)}
                    className={`${field} h-[34px] w-full min-w-0 appearance-none px-2 pr-8`}
                  >
                    <option>GST (CGST + SGST 18%)</option>
                    <option>GST (CGST + SGST 12%)</option>
                    <option>GST (CGST + SGST 5%)</option>
                    <option>IGST 18%</option>
                    <option>No GST</option>
                  </select>
                  <SelectChevron />
                </div>
              </SettingRow>
              <SettingRow title="Payment Terms">
                <div className="relative min-w-0">
                  <select
                    value={paymentTerms}
                    onChange={(event) => setPaymentTerms(event.target.value)}
                    className={`${field} h-[34px] w-full min-w-0 appearance-none px-2 pr-8`}
                  >
                    <option>Net 7 Days</option>
                    <option>Net 15 Days</option>
                    <option>Net 30 Days</option>
                    <option>Due on Receipt</option>
                    <option>Net 45 Days</option>
                  </select>
                  <SelectChevron />
                </div>
              </SettingRow>
              <SettingRow title="Auto-Reminders">
                <div className="flex min-w-0 items-center justify-end gap-3 text-[12px] text-white/65">
                  {autoReminders ? "Enabled" : "Disabled"}
                  <Toggle
                    checked={autoReminders}
                    onChange={setAutoReminders}
                    label="Enable automatic reminders"
                  />
                </div>
              </SettingRow>
            </div>
          </section>
          <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
            <h2 className="text-[17px] font-semibold">Live Invoice Summary</h2>
            <div className="mt-3 divide-y divide-white/[0.1] text-[12px]">
              <div className="flex justify-between gap-3 py-[9px]">
                <span className="text-white/65">Client</span>
                <span className="text-right">{clientName}</span>
              </div>
              <div className="flex justify-between py-[9px]">
                <span className="text-white/65">Taxable Value</span>
                <span>{formatINR(taxable)}</span>
              </div>
              <div className="flex justify-between py-[9px]">
                <span className="text-white/65">Total GST</span>
                <span>{formatINR(totalGst)}</span>
              </div>
              <div className="flex justify-between py-[10px] text-[15px] font-bold">
                <span className="text-white/80">Total Payable</span>
                <span className="text-[#53c999]">{formatINR(total)}</span>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                data-workspace-button="secondary"
                type={editingInvoice ? "button" : "submit"}
                form={editingInvoice ? undefined : "create-invoice-form"}
                value="Draft"
                onClick={editingInvoice ? () => router.push(`${invoicePath}/${editingInvoice.id}`) : undefined}
                className="h-[36px] whitespace-nowrap rounded-[7px] border border-white/[0.12] text-[12px] transition hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
              >
                {editingInvoice ? "Discard Changes" : "Save Draft"}
              </button>
              <button
                data-workspace-button="primary"
                type="submit"
                form="create-invoice-form"
                value={editingInvoice?.status ?? "Pending"}
                className="h-[36px] whitespace-nowrap rounded-[7px] bg-[#20ad83] text-[12px] font-medium transition hover:bg-[#2cc995] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22c58b]"
              >
                {editingInvoice ? "Update Invoice" : "Send Invoice"}
              </button>
            </div>
          </section>
        </aside>
      </form>
    </OwnerWorkspacePage>
  );
}
