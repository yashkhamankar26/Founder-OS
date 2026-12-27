"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  ArrowUpRightIcon,
  CalendarBlankIcon,
  CalendarDotsIcon,
  CaretDownIcon,
  ClipboardTextIcon,
  ClockIcon,
  CoinsIcon,
  DownloadSimpleIcon,
  FileTextIcon,
  FunnelSimpleIcon,
  PlusIcon,
  StackIcon,
  UploadSimpleIcon,
  type Icon,
} from "@phosphor-icons/react";
import { api, errorMessage } from "@/lib/api";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { useSearchParams } from "next/navigation";
import {
  button,
  field,
  panel,
  rupees,
  total,
  useWorkflows,
  type Invoice,
  type WorkflowView,
} from "./workflow-client";

type Action = (input: Record<string, unknown>) => Promise<boolean>;

const ownerPanel = "rounded-2xl border border-white/[0.12] bg-[#141414]";
const ownerControl = "inline-flex min-h-12 items-center justify-center gap-2.5 rounded-[13px] border px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400";
const ownerOutline = ownerControl + " border-white/75 bg-[#111111] text-white hover:bg-white/10";
const ownerPrimary = ownerControl + " border-emerald-600 bg-emerald-700 text-white hover:bg-emerald-800";
const ownerField = "mt-1.5 block h-11 rounded-[11px] border border-white/[0.14] bg-[#111111] text-sm text-white focus:border-emerald-400 focus:outline-none scheme-dark";
const invoiceFilters = [
  ["open", "Outstanding"],
  ["overdue", "Overdue"],
  ["follow-up", "Follow-up due"],
  ["all", "All issued invoices"],
] as const;

function CollectionIcon({ icon: Icon, large = false }: { icon: Icon; large?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-2xl bg-[#262626] text-white ${large ? "size-[72px]" : "size-[62px]"}`}>
      <Icon size={large ? 36 : 31} weight="bold" aria-hidden="true" />
    </span>
  );
}

function AgeingTable({ invoices, members, onOpen, owner }: {
  invoices: Invoice[];
  members: WorkflowView["members"];
  onOpen: (id: string) => void;
  owner: boolean;
}) {
  return (
    <div className={owner ? "overflow-x-auto" : "mt-2 overflow-auto"}>
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className={owner ? "bg-white/[0.06] text-white/75" : undefined}>
          <tr>
            {["Invoice", "Customer", "Outstanding", "Days overdue", "Assigned", "Last contact", "Next follow-up", "Promise", "Actions"].map((label) => (
              <th scope="col" className={owner ? "px-4 py-3 font-semibold" : "px-2 py-2"} key={label}>
                {label === "Actions" && !owner ? <span className="sr-only">Actions</span> : label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {invoices.map((row) => (
            <tr className={owner ? "border-t border-white/10 hover:bg-white/[0.03] [&>td]:px-4 [&>td]:py-3" : "border-t border-white/10 [&>td]:p-2"} key={row.id}>
              <td title={row.id}>{row.shortId}</td>
              <td>{row.client}</td>
              <td>{rupees(row.outstanding)}</td>
              <td>{row.due ? row.daysOverdue : "Date missing"}</td>
              <td>{members.find(({ id }) => id === row.follow?.assignee)?.name ?? "Unassigned"}</td>
              <td>{row.follow?.last?.slice(0, 10) ?? "—"}</td>
              <td>{row.follow?.next ?? "—"}</td>
              <td>{row.follow?.promise ?? "—"}</td>
              <td>
                <button
                  type="button"
                  data-workspace-button="secondary"
                  className={owner ? button + " border border-white/35 hover:bg-white/10" : button}
                  onClick={() => onOpen(row.id)}
                >
                  Open
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CollectionDetails({
  invoice,
  data,
  root,
  busy,
  action,
  endpoint,
}: {
  invoice: Invoice;
  data: WorkflowView;
  root: string;
  busy: boolean;
  action: Action;
  endpoint: string;
}) {
  const [review, setReview] = useState<{
    id: string;
    subject: string;
    body: string;
    to: string;
    reviewToken: string;
  }>();
  const [reviewError, setReviewError] = useState("");
  const [subject, setSubject] = useState(invoice.template?.subject ?? "");
  const [body, setBody] = useState(invoice.template?.body ?? "");
  const [paymentId, setPaymentId] = useState("");
  const [matchId, setMatchId] = useState("");
  const [bankEntryId, setBankEntryId] = useState("");
  const matches = data.matches;
  const match = matches.find((row) => row.id === matchId);
  const bank = data.bankEntries.find((row) => row.id === bankEntryId);
  const receipt = match ?? bank;
  const canWork = data.writeBilling && invoice.currentOutstanding > 0;

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    if (
      await action({
        action: "follow-up",
        invoiceId: invoice.id,
        assignee: values.get("assignee") || null,
        next: values.get("next") || null,
        promise: values.get("promise") || null,
        contact: values.get("contact"),
      })
    ) {
      const contact = form.elements.namedItem("contact") as HTMLInputElement;
      contact.value = "";
    }
  }
  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const id = paymentId || crypto.randomUUID();
    setPaymentId(id);
    if (
      await action({
        action: "payment",
        id,
        invoiceId: invoice.id,
        amount: receipt
          ? Math.abs(receipt.amount)
          : Number(values.get("amount")),
        date: receipt ? receipt.date.slice(0, 10) : values.get("date"),
        accountId: receipt ? undefined : values.get("account") || undefined,
        matchId: matchId || undefined,
        bankEntryId: bankEntryId || undefined,
        note: values.get("note"),
        reference: values.get("reference") || undefined,
      })
    ) {
      setPaymentId("");
      setMatchId("");
      setBankEntryId("");
      form.reset();
    }
  }

  return (
    <article className={panel + " space-y-4"} id={"invoice-" + invoice.id}>
      <header>
        <h2 className="text-lg font-semibold">{invoice.client}</h2>
        <p className="text-sm text-white/65">
          Invoice {invoice.id} · {rupees(invoice.currentOutstanding)}{" "}
          outstanding today
        </p>
        {data.owner && (
          <Link
            className="text-sm text-emerald-300"
            href={root + "/invoices/" + encodeURIComponent(invoice.id)}
          >
            Open invoice
          </Link>
        )}
      </header>
      <div className="grid gap-4 lg:grid-cols-2">
        {canWork && (
          <form
            className="space-y-3"
            onSubmit={(event) => void saveContact(event)}
          >
            <h3 className="font-medium">Follow-up</h3>
            <label className="block text-sm">
              Assigned team member
              <select
                name="assignee"
                className={field}
                defaultValue={invoice.follow?.assignee ?? ""}
              >
                <option value="">Unassigned</option>
                {data.members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-sm">
                Next follow-up
                <input
                  className={field}
                  type="date"
                  name="next"
                  defaultValue={invoice.follow?.next ?? ""}
                />
              </label>
              <label className="text-sm">
                Promised payment
                <input
                  className={field}
                  type="date"
                  name="promise"
                  defaultValue={invoice.follow?.promise ?? ""}
                />
              </label>
            </div>
            <label className="block text-sm">
              Contact notes
              <input
                className={field}
                name="contact"
                maxLength={2000}
                placeholder="Call, email, or conversation notes"
              />
            </label>
            <button
              className={button}
              data-workspace-button="primary"
              disabled={busy}
            >
              Save follow-up
            </button>
          </form>
        )}
        {data.writeBilling && data.writeFinance && (
          <form
            className="space-y-3"
            onChange={() => setPaymentId("")}
            onSubmit={(event) => void savePayment(event)}
          >
            <h3 className="font-medium">Record, match or correct payment</h3>
            <label className="block text-sm">
              Match posted receipt
              <select
                className={field}
                value={matchId}
                onChange={(event) => setMatchId(event.target.value)}
              >
                <option value="">Record a cash movement</option>
                {matches.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.description} · {rupees(row.amount)} · {row.date}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              Match imported deposit
              <select
                className={field}
                value={bankEntryId}
                onChange={(event) => setBankEntryId(event.target.value)}
              >
                <option value="">No imported deposit</option>
                {data.bankEntries.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.description} ? {rupees(row.amount)} ? {row.date}
                  </option>
                ))}
              </select>
            </label>
            {!receipt && (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-sm">
                    Amount (negative for correction)
                    <input
                      className={field}
                      required
                      name="amount"
                      type="number"
                      step="0.01"
                    />
                  </label>
                  <label className="text-sm">
                    Payment date
                    <input
                      className={field}
                      required
                      name="date"
                      type="date"
                      max={data.today}
                      defaultValue={data.today}
                    />
                  </label>
                </div>
                <label className="block text-sm">
                  Account
                  <select className={field} name="account" required>
                    <option value="">Select an account</option>
                    {data.accounts
                      .filter((row) => row.status === "Active")
                      .map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Bank reference
                  <input className={field} name="reference" maxLength={120} />
                </label>
              </>
            )}
            <label className="block text-sm">
              Notes or correction reason
              <input className={field} name="note" maxLength={2000} />
            </label>
            <button
              className={button}
              data-workspace-button="primary"
              disabled={busy}
            >
              {receipt ? "Match payment" : "Save payment"}
            </button>
          </form>
        )}
      </div>
      {canWork && (
        <section className="space-y-3 border-t border-white/10 pt-4">
          <h3 className="font-medium">Payment reminder</h3>
          <p className="text-sm text-white/65">
            {data.mail}
            {invoice.email
              ? " · " + invoice.email
              : " · Add a customer billing email to continue."}
          </p>
          {reviewError && (
            <p role="alert" className="text-sm text-rose-300">
              {reviewError}
            </p>
          )}
          {invoice.email && (
            <form
              className="space-y-3"
              onSubmit={async (event) => {
                event.preventDefault();
                setReview(undefined);
                setReviewError("");
                try {
                  const draft = await api<
                    Omit<NonNullable<typeof review>, "id">
                  >(endpoint + "/reminders/review", "POST", {
                    invoiceId: invoice.id,
                    subject,
                    body,
                  });
                  setReview({ ...draft, id: crypto.randomUUID() });
                } catch (failure) {
                  setReviewError(errorMessage(failure));
                }
              }}
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-workspace-button="secondary"
                  className={button}
                  onClick={() => {
                    setSubject(invoice.template?.subject ?? "");
                    setBody(invoice.template?.body ?? "");
                  }}
                >
                  Use payment reminder template
                </button>
                <button
                  type="button"
                  data-workspace-button="secondary"
                  className={button}
                  onClick={() => {
                    setSubject(invoice.followUpTemplate?.subject ?? "");
                    setBody(invoice.followUpTemplate?.body ?? "");
                  }}
                >
                  Use follow-up template
                </button>
                <button
                  type="button"
                  data-workspace-button="secondary"
                  className={button}
                  onClick={() => {
                    setSubject("");
                    setBody("");
                  }}
                >
                  Compose manually
                </button>
              </div>
              <label className="block text-sm">
                Subject
                <input
                  className={field}
                  required
                  value={subject}
                  maxLength={180}
                  onChange={(event) => setSubject(event.target.value)}
                />
              </label>
              <label className="block text-sm">
                Message
                <textarea
                  className={field}
                  required
                  rows={5}
                  value={body}
                  maxLength={4000}
                  onChange={(event) => setBody(event.target.value)}
                />
              </label>
              <button
                className={button}
                data-workspace-button="secondary"
                disabled={!subject.trim() || !body.trim()}
              >
                Review reminder
              </button>
            </form>
          )}
          {review && (
            <section
              aria-label="Review reminder"
              className="space-y-2 rounded-lg border border-emerald-400/30 p-3 text-sm"
            >
              <h4 className="font-semibold">Review reminder</h4>
              <p>To {review.to}</p>
              <p>{review.subject}</p>
              <p className="whitespace-pre-wrap text-white/75">{review.body}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  data-workspace-button="secondary"
                  onClick={() => setReview(undefined)}
                >
                  Back to editing
                </button>
                <button
                  className={button}
                  data-workspace-button="primary"
                  disabled={busy || data.mail !== "SMTP configured"}
                  onClick={async () => {
                    if (
                      await action({
                        action: "reminder",
                        id: review.id,
                        subject: review.subject,
                        body: review.body,
                        reviewToken: review.reviewToken,
                        invoiceId: invoice.id,
                      })
                    )
                      setReview(undefined);
                  }}
                >
                  Send reviewed reminder
                </button>
              </div>
            </section>
          )}
        </section>
      )}
      <section className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-3">
        <div>
          <h3 className="font-medium">Payments</h3>
          <ul className="mt-2 space-y-2 text-sm text-white/70">
            {invoice.payments.map((row) => (
              <li key={row.id}>
                {row.date} · {rupees(row.amount)}
                {row.reference ? " · " + row.reference : ""}
              </li>
            ))}
            {invoice.historicalPayment && (
              <li>
                {invoice.historicalPayment.date ?? "Date unavailable"} ?{" "}
                {rupees(invoice.historicalPayment.amount)} ? Historical payment
              </li>
            )}
            {!invoice.payments.length && !invoice.historicalPayment && (
              <li>No payments recorded.</li>
            )}
          </ul>
        </div>
        <div>
          <h3 className="font-medium">Follow-up history</h3>
          <ul className="mt-2 space-y-2 text-sm text-white/70">
            {invoice.history.map((row) => (
              <li key={row.id}>
                {row.at.slice(0, 10)} · {row.actor} · {row.text}
              </li>
            ))}
            {!invoice.history.length && <li>No collection activity yet.</li>}
          </ul>
        </div>
        {data.writeBilling && (
          <div>
            <h3 className="font-medium">Reminder delivery</h3>
            <ul className="mt-2 space-y-2 text-sm text-white/70">
              {invoice.reminders.map((row) => (
                <li key={row.id}>
                  {row.date.slice(0, 10)} · {row.subject} · {row.status}
                  {canWork && row.status === "Failed" && (
                    <button
                      data-workspace-button="secondary"
                      className={button + " ml-2"}
                      disabled={busy || data.mail !== "SMTP configured"}
                      onClick={() =>
                        void action({ action: "retry-reminder", id: row.id })
                      }
                    >
                      Retry
                    </button>
                  )}
                </li>
              ))}
              {!invoice.reminders.length && <li>No delivery attempts yet.</li>}
            </ul>
          </div>
        )}
      </section>
    </article>
  );
}

export default function CollectionsPage({
  shell = "owner",
}: {
  shell?: "owner" | "finance" | "admin";
}) {
  const search = useSearchParams();
  const [cutoff, setCutoff] = useState("");
  const [filter, setFilter] = useState(search.get("invoice") ? "all" : "open");
  const [selected, setSelected] = useState(search.get("invoice") ?? "");
  const { data, error, workspace, busy, action, endpoint } =
    useWorkflows(cutoff);
  const invoices = data?.invoices ?? [];
  const visible = invoices.filter(
    (row) =>
      filter === "all" ||
      (filter === "open" && row.outstanding > 0) ||
      (filter === "overdue" && row.daysOverdue > 0) ||
      (filter === "follow-up" &&
        row.currentOutstanding > 0 &&
        row.follow?.notified),
  );
  const detail = invoices.find(({ id }) => id === selected);
  const root = workspace + "/" + shell;
  const overdue = invoices.filter(({ daysOverdue }) => daysOverdue > 0);
  const outstandingValue = rupees(total(invoices.map(({ outstanding }) => outstanding)));
  const overdueValue = rupees(total(overdue.map(({ outstanding }) => outstanding)));
  const hasLegacyDates = invoices.some((row) => row.unverified || !row.issued);
  const ageingExport = data ? "/api/founder" + endpoint + "/ageing?cutoff=" + encodeURIComponent(data.cutoff) : "";
  const loadStatus = error
    ? <p role="alert" className="text-sm text-rose-300">{error}</p>
    : !data && <p role="status" className="text-sm text-white/75">Loading collections…</p>;
  const invoiceDetails = data && detail && (
    <CollectionDetails
      key={detail.id}
      invoice={detail}
      data={data}
      root={root}
      busy={busy}
      action={action}
      endpoint={endpoint}
    />
  );

  if (shell === "owner") {
    const averageDays = overdue.length
      ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(
        overdue.reduce((sum, invoice) => sum + invoice.daysOverdue, 0) / overdue.length,
      )
      : "—";
    const metrics = [
      { title: "Outstanding", value: outstandingValue, icon: FileTextIcon },
      { title: "Overdue", value: overdueValue, icon: ClockIcon },
      { title: "Total Invoices", value: invoices.length, icon: ClipboardTextIcon },
      { title: "Avg. Days Overdue", value: averageDays, icon: StackIcon },
    ];
    const createInvoice = root + "/invoices/create";
    const viewInvoices = root + "/invoices";
    const filters = invoiceFilters.map(([value, label]) => <option key={value} value={value}>{label}</option>);

    return (
      <OwnerWorkspacePage activePage="Collections" title={null}>
        <div className="space-y-[18px] pb-6 text-white">
          <header className="flex items-center gap-4 sm:gap-5">
            <CollectionIcon icon={CoinsIcon} />
            <div className="min-w-0">
              <h1 className="text-[30px] leading-[1.15] font-bold tracking-[-0.025em]">Collections</h1>
              <p className="mt-1 text-sm text-white/90">
                Review invoice ageing at the selected cutoff. Actions use the balance due today.
              </p>
            </div>
          </header>

          <div className="flex flex-wrap gap-x-4 gap-y-3 pt-1">
            <label className="relative block w-[180px] text-sm font-medium">
              Ageing cutoff
              <input
                className={ownerField + " w-full px-3 pl-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:left-3.5 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"}
                type="date"
                lang="en-IN"
                value={cutoff || data?.today || ""}
                max={data?.today}
                onChange={(event) => setCutoff(event.target.value)}
              />
              <CalendarBlankIcon className="pointer-events-none absolute bottom-3.5 left-3.5" size={17} weight="bold" aria-hidden="true" />
            </label>
            <label className="relative block w-[176px] text-sm font-medium">
              Show
              <select className={ownerField + " w-full appearance-none pl-3.5 pr-8"} value={filter} onChange={(event) => setFilter(event.target.value)}>
                {filters}
              </select>
              <CaretDownIcon className="pointer-events-none absolute right-3.5 bottom-3.5" size={16} weight="bold" aria-hidden="true" />
            </label>
          </div>

          {loadStatus}
          {data && (
            <>
              <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Invoice ageing totals">
                {metrics.map(({ title, value, icon }) => (
                  <div key={title} className={ownerPanel + " flex min-h-24 min-w-0 items-center gap-4 px-4 py-3 2xl:gap-6"}>
                    <CollectionIcon icon={icon} />
                    <div className="min-w-0">
                      <dt className="text-sm text-white/85">{title}</dt>
                      <dd className="mt-1 text-[26px] leading-8 font-bold break-words tabular-nums">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>

              <section className={ownerPanel + " flex min-h-[130px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-6"}>
                <div className="flex min-w-0 items-start gap-4 sm:gap-6">
                  <CollectionIcon icon={CalendarDotsIcon} />
                  <div>
                    <h2 className="text-lg leading-6 font-bold">As of {data.cutoff}</h2>
                    <p className="mt-2 text-sm">Outstanding {outstandingValue} · Overdue {overdueValue}</p>
                    {hasLegacyDates && (
                      <p className="mt-2 text-sm text-amber-200">
                        Some legacy records have missing issue or payment dates. Historical balances for those invoices may be incomplete.
                      </p>
                    )}
                    {visible.length === 0 && (
                      <p className="mt-2 text-sm text-white/80">
                        No invoices match this filter.{" "}
                        <Link href={viewInvoices} className="font-medium text-white underline underline-offset-2 hover:text-white/80">View invoices</Link>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3.5">
                  <a href={ageingExport} className={ownerOutline}>
                    <DownloadSimpleIcon size={19} weight="bold" aria-hidden="true" />
                    Download ageing CSV
                  </a>
                  <Link href={viewInvoices} className={ownerPrimary}>
                    <ArrowUpRightIcon size={16} weight="bold" aria-hidden="true" />
                    View invoices
                  </Link>
                </div>
              </section>

              <section className={ownerPanel + " flex min-h-[340px] flex-col"}>
                <header className="flex flex-wrap items-start justify-between gap-4 px-5 pt-4 sm:px-6">
                  <div>
                    <h2 className="text-xl leading-7 font-bold tracking-[-0.02em]">Invoice Ageing Details</h2>
                    <p className="mt-0.5 text-sm text-white/80">Customer-wise invoice ageing with action options.</p>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    {data.writeBilling && (
                      <Link href={createInvoice} className={ownerPrimary}>
                        <PlusIcon size={20} aria-hidden="true" />
                        Add invoice
                      </Link>
                    )}
                    <details className="relative">
                      <summary className={ownerOutline + " cursor-pointer list-none [&::-webkit-details-marker]:hidden"}>
                        <FunnelSimpleIcon size={19} weight="bold" aria-hidden="true" />
                        Filters
                      </summary>
                      <div className="absolute right-0 z-10 mt-2 w-52 rounded-xl border border-white/15 bg-[#181818] p-3 shadow-xl">
                        <label className="block text-sm font-medium">
                          Show invoices
                          <select className={ownerField + " w-full px-2"} value={filter} onChange={(event) => setFilter(event.target.value)}>
                            {filters}
                          </select>
                        </label>
                      </div>
                    </details>
                  </div>
                </header>
                {visible.length ? (
                  <div className="mt-4">
                    <AgeingTable invoices={visible} members={data.members} onOpen={setSelected} owner />
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center px-5 py-7 text-center">
                    <CollectionIcon icon={FileTextIcon} large />
                    <h3 className="mt-3 text-xl font-bold">No invoices found</h3>
                    <p className="mt-1.5 text-sm text-white/80">There are no invoices matching the selected filter.</p>
                    {data.writeBilling && (
                      <div className="mt-5 flex flex-wrap justify-center gap-3 sm:gap-8">
                        <Link href={createInvoice} className={ownerPrimary}>
                          <PlusIcon size={20} aria-hidden="true" />
                          Add invoice
                        </Link>
                        <Link href={root + "/import-data?type=invoices"} className={ownerOutline}>
                          <UploadSimpleIcon size={19} weight="bold" aria-hidden="true" />
                          Import CSV
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </section>
              {invoiceDetails}
            </>
          )}
        </div>
      </OwnerWorkspacePage>
    );
  }

  return (
    <main className="space-y-4 p-4 sm:p-6">
      <header>
        <h1 className="text-2xl font-semibold">Collections</h1>
        <p className="text-sm text-white/65">
          Review invoice ageing at the selected cutoff. Actions use the balance
          due today.
        </p>
      </header>
      {error && (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Ageing cutoff
          <input
            className={field}
            type="date"
            value={cutoff || data?.today || ""}
            max={data?.today}
            onChange={(event) => setCutoff(event.target.value)}
          />
        </label>
        <label className="text-sm">
          Show
          <select
            className={field}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {invoiceFilters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      {!data && !error && <p role="status">Loading collections…</p>}
      {data && (
        <>
          <section className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">As of {data.cutoff}</h2>
              <a
                className={button}
                data-workspace-button="secondary"
                href={ageingExport}
              >
                Download ageing CSV
              </a>
            </div>
            <p className="my-2 text-sm">
              Outstanding {outstandingValue} · Overdue {overdueValue}
            </p>
            {hasLegacyDates && (
              <p className="text-sm text-amber-200">
                Some legacy records have missing issue or payment dates.
                Historical balances for those invoices may be incomplete.
              </p>
            )}
            {!visible.length ? (
              <p className="mt-2 text-sm text-white/65">
                No invoices match this filter.{" "}
                <Link href={root + "/invoices"} className="text-emerald-300">
                  View invoices
                </Link>
              </p>
            ) : (
              <AgeingTable invoices={visible} members={data.members} onOpen={setSelected} owner={false} />
            )}
          </section>
          {invoiceDetails}
        </>
      )}
    </main>
  );
}
