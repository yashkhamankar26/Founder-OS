"use client";

import { readWorkspaceStorage, saveWorkspaceStorage, subscribe } from "@/lib/workspace-state";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  readInvoices,
  saveInvoices,
  subscribeToInvoices,
} from "../invoice-store";

type InvoiceStatus = "Paid" | "Overdue" | "Pending" | "Draft";
type LineItem = {
  description: string;
  hsn: string;
  quantity: number;
  rate: number;
  gst: number;
};
type TimelineItem = {
  title: string;
  detail: string;
  tone: "green" | "gray" | "amber";
};
type InvoiceRecord = {
  id: string;
  client: string;
  email: string;
  gstin: string;
  address: string;
  issueDate: string;
  dueDate: string;
  total: number;
  paid: number;
  status: InvoiceStatus;
  paymentMethod: string;
  paidDate: string;
  items: LineItem[];
  timeline: TimelineItem[];
};

const savedInvoiceKey = (invoiceId: string) =>
  `founder-os-invoice-detail:${invoiceId}`;
const emptyInvoiceList: ReturnType<typeof readInvoices> = [];
let savedInvoiceSnapshot:
  | { id: string; raw: string | null; value: InvoiceRecord | null }
  | undefined;

function readSavedInvoice(invoiceId: string) {
  if (typeof window === "undefined") return null;
  const raw = readWorkspaceStorage(savedInvoiceKey(invoiceId));
  if (savedInvoiceSnapshot?.id === invoiceId && savedInvoiceSnapshot.raw === raw) {
    return savedInvoiceSnapshot.value;
  }
  if (raw === null) {
    savedInvoiceSnapshot = { id: invoiceId, raw, value: null };
    return null;
  }
  try {
    const invoice = JSON.parse(raw) as InvoiceRecord;
    if (invoice.id !== invoiceId) throw new Error("Invoice id mismatch");
    savedInvoiceSnapshot = { id: invoiceId, raw, value: invoice };
    return invoice;
  } catch {

    savedInvoiceSnapshot = { id: invoiceId, raw: null, value: null };
    return null;
  }
}

const subscribeToSavedInvoice = subscribe;

function saveInvoiceDetail(invoice: InvoiceRecord) {
  const raw = JSON.stringify(invoice);
  return saveWorkspaceStorage(savedInvoiceKey(invoice.id), raw);
}


const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;
const date = (value: string) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      })
    : "—";
const statusClass: Record<InvoiceStatus, string> = {
  Paid: "bg-[#1d5236] text-[#78d59b]",
  Overdue: "bg-[#5a2928] text-[#f28b84]",
  Pending: "bg-[#624817] text-[#f4d079]",
  Draft: "bg-[#4a4b4d] text-white/90",
};

function LogoMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 36"
      className="h-10 w-10 shrink-0 text-white"
    >
      <path
        fill="currentColor"
        d="M2 3.5 10 1v9H2zM13 1h17v8H13zM2 12h8v8H2zM13 11h17v8H13zM2 21h8v13l-8 2zM13 21h8v8h-8z"
      />
    </svg>
  );
}

function InvoiceEditPage({
  invoice,
  onClose,
  onSave,
}: {
  invoice: InvoiceRecord;
  onClose: () => void;
  onSave: (client: string, email: string, dueDate: string) => void;
}) {
  const [client, setClient] = useState(invoice.client);
  const [email, setEmail] = useState(invoice.email);
  const [dueDate, setDueDate] = useState(invoice.dueDate);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(client.trim(), email.trim(), dueDate);
  }
  const inputClass =
    "mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#111212] px-3 text-sm text-white outline-none focus:border-[#30bd78]";
  return (
    <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
      <article className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[22px] py-[20px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
        <div className="flex items-center justify-between border-b border-white/[0.12] pb-[15px]">
          <div className="flex items-center gap-[10px]">
            <LogoMark />
            <div>
              <h2 className="text-[20px] font-semibold">Edit Invoice #{invoice.id}</h2>
              <p className="text-[12px] text-white/60">Update customer and payment details.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel editing"
            className="rounded-md px-2 py-1 text-white/60 hover:bg-white/10"
          >
            ✕
          </button>
        </div>
        <div className="mt-[16px] flex items-start justify-between gap-4">
          <div>
            <p className="text-[14px] text-white/65">Billed To</p>
            <p className="mt-1 text-[13px] text-white/55">
              GSTIN: {invoice.gstin} · {invoice.address}
            </p>
          </div>
          <div className="text-right text-[13px] text-white/65">
            <p>Issue date: {date(invoice.issueDate)}</p>
            <p>Due date: {date(dueDate)}</p>
          </div>
        </div>
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-white/70">
            Client name
            <input
              required
              value={client}
              onChange={(event) => setClient(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block text-xs text-white/70">
            Billing email
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="block text-xs text-white/70">
            Due date
            <input
              required
              type="date"
              value={dueDate}
              min={invoice.issueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={inputClass}
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#20ad6b] px-4 py-2 text-sm font-medium hover:bg-[#28c67b]"
            >
              Save Changes
            </button>
          </div>
        </form>
      </article>
      <aside className="space-y-[12px]">
        <article className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[15px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
          <h2 className="text-[17px] font-semibold">Payment Summary</h2>
          <dl className="mt-[10px]">
            {[
              ["Total Amount", money(invoice.total)],
              ["Amount Paid", money(invoice.paid)],
              ["Balance Due", money(Math.max(invoice.total - invoice.paid, 0))],
              ["Payment Method", invoice.paymentMethod],
              ["Paid Date", date(invoice.paidDate)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 border-b border-white/[0.1] py-[12px] last:border-0"
              >
                <dt className="text-[14px] text-white/65">{label}</dt>
                <dd className="truncate text-right text-[14px]">{value}</dd>
              </div>
            ))}
          </dl>
        </article>
        <article className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[15px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
          <h2 className="text-[17px] font-semibold">Invoice Activity Timeline</h2>
          <ol className="mt-[10px] border-t border-white/[0.1] pt-[3px]">
            {invoice.timeline.map((item, index) => (
              <li
                key={`${item.title}-${index}`}
                className="relative flex gap-[12px] py-[9px] first:pt-[13px]"
              >
                <span
                  className={`relative z-10 mt-[5px] h-[10px] w-[10px] shrink-0 rounded-full ${item.tone === "green" ? "bg-[#35b77d]" : item.tone === "amber" ? "bg-[#d5a644]" : "bg-[#626565]"}`}
                />
                <div className="min-w-0">
                  <p className="text-[13px] leading-[1.4]">{item.title}</p>
                  <p className="mt-[1px] text-[12px] text-white/55">{item.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>
      </aside>
    </div>
  );
}

export default function InvoiceDetailsPage() {
  const { orgSlug, invoiceId } = useParams<{
    orgSlug: string;
    invoiceId: string;
  }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invoiceBase = `/${encodeURIComponent(orgSlug)}/owner/invoices`;
  const savedInvoice = useSyncExternalStore(
    subscribeToSavedInvoice,
    () => readSavedInvoice(invoiceId),
    () => null,
  );
  const invoices = useSyncExternalStore(
    subscribeToInvoices,
    () => readInvoices(emptyInvoiceList),
    () => emptyInvoiceList,
  );
  const storedInvoice = invoices.find((item) => item.id === invoiceId);
  const invoice: InvoiceRecord = savedInvoice ?? {
    id: invoiceId, client: storedInvoice?.client || "", email: "", gstin: "", address: "", issueDate: storedInvoice?.issueDate || "", dueDate: storedInvoice?.dueDate || "",
    total: storedInvoice?.amount || 0, paid: storedInvoice?.paidAmount || 0, status: storedInvoice?.status || "Draft", paymentMethod: "", paidDate: "", items: [], timeline: [],
  };
  const [editOpen, setEditOpen] = useState(searchParams.get("mode") === "edit");
  const [notice, setNotice] = useState("");
  const subtotal = useMemo(
    () => invoice.items.reduce((sum, item) => sum + item.rate, 0),
    [invoice.items],
  );
  const taxTotal = useMemo(
    () => invoice.items.reduce((sum, item) => sum + item.gst, 0),
    [invoice.items],
  );
  const balance = Math.max(invoice.total - invoice.paid, 0);

  function updateInvoice(update: Partial<InvoiceRecord>) {
    return saveInvoiceDetail({ ...invoice, ...update });
  }

  async function saveEdit(client: string, email: string, dueDate: string) {
    const saved = updateInvoice({ client, email, dueDate });
    const storedInvoices = readInvoices([]);
    if (storedInvoices.some((item) => item.id === invoice.id)) {
      saveInvoices(
        storedInvoices.map((item) =>
          item.id === invoice.id ? { ...item, client, dueDate } : item,
        ),
      );
    }
    if (!(await saved)) return;
    setEditOpen(false);
    router.replace(`${invoiceBase}/${invoice.id}`);
    setNotice("Invoice details updated.");
  }

  function closeEdit() {
    setEditOpen(false);
    router.replace(`${invoiceBase}/${invoice.id}`);
  }

  const collectionsUrl = "/" + encodeURIComponent(orgSlug) + "/owner/collections?invoice=" + encodeURIComponent(invoiceId);

  if (!storedInvoice) return <OwnerWorkspacePage activePage="Invoices" title="Invoice not found"><Link href={invoiceBase}>Back to invoices</Link></OwnerWorkspacePage>;

  if (editOpen) {
    return (
      <OwnerWorkspacePage
        activePage={`Invoices / #${invoice.id}`}
        title={`Edit Invoice #${invoice.id}`}
        description={`Issued on ${date(invoice.issueDate)} • Due on ${date(invoice.dueDate)}`}
      >
        <div className="mb-[12px] flex items-center gap-3">
          <button
            type="button"
            onClick={closeEdit}
            className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[12px] text-[12px] text-white/90 transition hover:bg-white/[0.06]"
          >
            ← Back to Invoice
          </button>
          <span
            className={`inline-flex rounded-full px-[10px] py-[5px] text-[12px] ${statusClass[invoice.status]}`}
          >
            {invoice.status}
          </span>
        </div>
        <InvoiceEditPage
          key={`${invoice.id}-${invoice.client}-${invoice.email}-${invoice.dueDate}`}
          invoice={invoice}
          onClose={closeEdit}
          onSave={saveEdit}
        />
      </OwnerWorkspacePage>
    );
  }

  return (
    <OwnerWorkspacePage
      activePage={`Invoices / #${invoice.id}`}
      title={`Invoice #${invoice.id}`}
      description={`Issued on ${date(invoice.issueDate)} • Due on ${date(invoice.dueDate)}`}
      actions={
        <>
          <button
            type="button"
            onClick={() => window.print()}
            className="invoice-no-print inline-flex h-[34px] items-center gap-[7px] rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[11px] text-[12px] hover:bg-white/[0.06]"
          >
            ↓ Download PDF
          </button>
          <Link href={collectionsUrl} data-workspace-button="secondary" className="invoice-no-print rounded-lg px-3 py-2">Review Reminder</Link>
          <Link
            href={`${invoiceBase}/${invoice.id}/edit`}
            className="invoice-no-print inline-flex h-[34px] items-center gap-[7px] rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[11px] text-[12px] hover:bg-white/[0.06]"
          >
            ✎ Edit Invoice
          </Link>
          <Link href={collectionsUrl} data-workspace-button="primary" className="invoice-no-print rounded-lg px-3 py-2">Manage Payments</Link>
        </>
      }
    >
      <div className="invoice-no-print mb-[12px]">
        <Link
          href={invoiceBase}
          className="inline-flex h-[34px] items-center gap-2 rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[12px] text-[12px] text-white/90 transition hover:bg-white/[0.06]"
        >
          ← Back to Invoices
        </Link>
        <span
          className={`ml-3 inline-flex rounded-full px-[10px] py-[5px] text-[12px] ${statusClass[invoice.status]}`}
        >
          {invoice.status}
        </span>
      </div>
      {notice && (
        <div
          role="status"
          className="invoice-no-print mb-3 flex items-center justify-between rounded-lg border border-[#258750]/30 bg-[#173421]/60 px-3 py-2 text-xs text-[#91e2ad]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="ml-3 text-white/60 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid items-start gap-[12px] xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,0.9fr)]">
        <article
          id="invoice-print"
          className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] px-[22px] py-[20px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]"
        >
          <header className="flex items-start justify-between gap-4 border-b border-white/[0.12] pb-[15px]">
            <div className="flex items-start gap-[10px]">
              <LogoMark />
              <div>
                <h2 className="text-[21px] font-semibold leading-7">
                  Founder OS
                </h2>
                <p className="text-[12px]">Company GSTIN: 27AABCF8921M1Z4</p>
                <p className="text-[12px] text-white/75">Mumbai address</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[20px] font-semibold uppercase leading-6">
                Tax Invoice /
              </p>
              <p className="text-[18px]">#{invoice.id}</p>
            </div>
          </header>
          <div className="mt-[16px]">
            <p className="text-[14px] text-white/65">Billed To</p>
            <p className="text-[14px] font-semibold">{invoice.client}</p>
            <p className="text-[13px]">{invoice.email}</p>
            <p className="text-[13px]">GSTIN: {invoice.gstin}</p>
            <p className="text-[13px]">{invoice.address}</p>
          </div>

          <div className="mt-[16px] overflow-x-auto rounded-[8px] border border-white/[0.1]">
            <table className="w-full min-w-[600px] border-collapse text-left text-[12px]">
              <thead>
                <tr className="bg-white/[0.08] text-white/75">
                  <th className="px-[8px] py-[8px] font-medium">Description</th>
                  <th className="px-[8px] py-[8px] font-medium">HSN/SAC</th>
                  <th className="px-[8px] py-[8px] text-center font-medium">
                    Qty
                  </th>
                  <th className="px-[8px] py-[8px] text-right font-medium">
                    Rate
                  </th>
                  <th className="px-[8px] py-[8px] text-right font-medium">
                    GST (18%)
                  </th>
                  <th className="px-[8px] py-[8px] text-right font-medium">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item) => (
                  <tr
                    key={item.description}
                    className="border-t border-white/[0.09]"
                  >
                    <td className="px-[8px] py-[7px]">{item.description}</td>
                    <td className="px-[8px] py-[7px]">{item.hsn}</td>
                    <td className="px-[8px] py-[7px] text-center">
                      {item.quantity}
                    </td>
                    <td className="whitespace-nowrap px-[8px] py-[7px] text-right">
                      {money(item.rate)}
                    </td>
                    <td className="whitespace-nowrap px-[8px] py-[7px] text-right">
                      {money(item.gst)}
                    </td>
                    <td className="whitespace-nowrap px-[8px] py-[7px] text-right">
                      {money((item.rate + item.gst) * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} className="px-[8px] py-[5px] text-right">
                    Subtotal
                  </td>
                  <td className="px-[8px] py-[5px] text-right">
                    {money(subtotal)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-[8px] py-[5px] text-right">
                    CGST (9%)
                  </td>
                  <td className="px-[8px] py-[5px] text-right">
                    {money(Math.round(taxTotal / 2))}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-[8px] py-[5px] text-right">
                    SGST (9%)
                  </td>
                  <td className="px-[8px] py-[5px] text-right">
                    {money(taxTotal - Math.round(taxTotal / 2))}
                  </td>
                </tr>
                <tr className="border-t border-white/[0.14] bg-white/[0.04] text-[13px] font-semibold">
                  <td colSpan={5} className="px-[8px] py-[7px] text-right">
                    Grand Total
                  </td>
                  <td className="px-[8px] py-[7px] text-right">
                    {money(invoice.total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-[16px] text-[11px] leading-[1.55] text-white/75">
            <p>Please make payment to our bank account.</p>
            <p>Please make cheques payable to Founder OS.</p>
            <p>Bank account — Tech Nanomia Bioviai</p>
            <p>Bank Deposit — PSP B40</p>
            <p>GSTIN: 27AABCF8921M1Z4</p>
          </div>
          <div className="invoice-no-print mt-[18px] border-t border-white/[0.1] pt-3 text-[10px] text-white/45">

          </div>
        </article>

        <div className="space-y-[12px]">
          <article className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[15px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
            <h2 className="text-[17px] font-semibold">Payment Summary</h2>
            <dl className="mt-[10px]">
              <div className="flex items-center justify-between border-b border-white/[0.1] py-[12px]">
                <dt className="text-[14px] text-white/65">Total Amount</dt>
                <dd className="text-[17px] font-semibold">
                  {money(invoice.total)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/[0.1] py-[12px]">
                <dt className="text-[14px] text-white/65">Amount Paid</dt>
                <dd className="text-[17px] font-semibold text-[#50ba8b]">
                  {money(invoice.paid)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-white/[0.1] py-[12px]">
                <dt className="text-[14px] text-white/65">Balance Due</dt>
                <dd className="text-[17px] font-semibold">{money(balance)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.1] py-[12px]">
                <dt className="shrink-0 text-[14px] text-white/65">
                  Payment Method
                </dt>
                <dd className="truncate text-right text-[14px]">
                  {invoice.paymentMethod}
                </dd>
              </div>
              <div className="flex items-center justify-between py-[12px]">
                <dt className="text-[14px] text-white/65">Paid Date</dt>
                <dd className="text-[14px]">{date(invoice.paidDate)}</dd>
              </div>
            </dl>
          </article>

          <article className="rounded-[11px] border border-white/[0.1] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-[15px] shadow-[0_5px_18px_rgba(0,0,0,0.14)]">
            <h2 className="text-[17px] font-semibold">
              Invoice Activity Timeline
            </h2>
            <ol className="mt-[10px] border-t border-white/[0.1] pt-[3px]">
              {invoice.timeline.map((item, index) => (
                <li
                  key={`${item.title}-${index}`}
                  className="relative flex gap-[12px] py-[9px] first:pt-[13px]"
                >
                  <span
                    className={`relative z-10 mt-[5px] h-[10px] w-[10px] shrink-0 rounded-full ${item.tone === "green" ? "bg-[#35b77d]" : item.tone === "amber" ? "bg-[#d5a644]" : "bg-[#626565]"}`}
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] leading-[1.4]">{item.title}</p>
                    <p className="mt-[1px] text-[12px] text-white/55">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

          </article>
        </div>
      </div>
      <style jsx global>{`
        @media print {
          body {
            background: #fff !important;
            color: #111 !important;
          }
          body * {
            visibility: hidden !important;
          }
          #invoice-print,
          #invoice-print * {
            visibility: visible !important;
            color: #111 !important;
          }
          #invoice-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: #fff !important;
            border: 0 !important;
            box-shadow: none !important;
          }
          .invoice-no-print {
            display: none !important;
          }
        }
      `}</style>
    </OwnerWorkspacePage>
  );
}
