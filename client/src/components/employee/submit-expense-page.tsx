"use client";

import {
  ArrowRightIcon,
  CalendarBlankIcon,
  CalculatorIcon,
  CarIcon,
  CaretDownIcon,
  CloudArrowUpIcon,
  CloudIcon,
  CreditCardIcon,
  CurrencyInrIcon,
  FilePdfIcon,
  FileTextIcon,
  FloppyDiskIcon,
  FolderIcon,
  InfoIcon,
  PaperclipIcon,
  PaperPlaneTiltIcon,
  SuitcaseIcon,
  TagIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  readExpenses,
  subscribeToExpenses,
  type StoredExpense,
} from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";
import { api, errorMessage } from "@/lib/api";
import { calendarDate, reportingDate } from "@/lib/reporting-dates";
import { refreshWorkspace } from "@/lib/workspace-state";
import {
  employeeExpenseStatus,
  employeeMoney,
} from "./employee-dashboard-metrics";
import { useEmployeeWorkspace } from "./employee-workspace-shell";

type Fields = {
  title: string;
  date: string;
  category: string;
  amount: string;
  method: string;
  project: string;
  notes: string;
};
type Receipt =
  | { name: string; size: number; kind: "draft" | "previous" }
  | { name: string; size: number; kind: "upload"; file: File };
type Draft = {
  fields: Fields;
  revision: string;
  resubmitId?: string;
  receipt?: { name: string; size: number };
};
type FormData = {
  draft: Draft | null;
  categories: string[];
  projects: string[];
};

const empty: StoredExpense[] = [];
const methods = ["Corporate Card", "NEFT", "UPI", "Bank Transfer", "Cash"];
const supportedTypes = ["image/png", "image/jpeg", "application/pdf"];
const maxReceiptSize = 10 * 1024 * 1024;
const displayDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const panel = "rounded-[12px] border border-[#292d2e] bg-[#141718]";
const fieldFrame =
  "relative flex min-h-11 items-center gap-3 rounded-[10px] border border-[#2d3132] bg-[#1c1f20] px-3.5 text-[#f0f3f3] transition focus-within:border-[#1ec79b]";
const control =
  "min-w-0 w-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#b5bbbe]";
const actionButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-[9px] px-4 transition-colors";
const statusColors = {
  Approved: "bg-[#0f4435] text-[#c6ffea]",
  Pending: "bg-[#533d12] text-[#ffe5aa]",
  Rejected: "bg-[#572727] text-[#ffe3e3]",
  Reimbursed: "bg-[#104837] text-[#bcffe8]",
};
const recentColors = [
  "bg-[#0c3b2d] text-[#4fe3b7]",
  "bg-[#332346] text-[#e3ccff]",
  "bg-[#4d3813] text-[#ffce70]",
  "bg-[#492825] text-[#ffa688]",
];

function formatDate(date: string) {
  const day = calendarDate(date);
  return day ? displayDate.format(new Date(`${day}T00:00:00Z`)) : "—";
}

function fileSize(bytes: number) {
  if (!bytes) return "Receipt";
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function fileData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("The receipt could not be read."));
    reader.onerror = () => reject(new Error("The receipt could not be read."));
    reader.readAsDataURL(file);
  });
}

function Field({
  id,
  title,
  required,
  optional,
  children,
}: {
  id: string;
  title: string;
  required?: boolean;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[16px] font-semibold">
        {title}
        {required && (
          <span aria-hidden="true" className="text-[#fb8b86]">
            {" "}
            *
          </span>
        )}
        {optional && (
          <span className="font-normal text-[#c4c9ca]"> (Optional)</span>
        )}
      </label>
      {children}
    </div>
  );
}

export default function SubmitExpensePage() {
  const requested = useSearchParams().get("resubmit");
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    readExpenses,
    () => empty,
  );
  const previous = requested
    ? expenses.find(
        ({ id, status }) => String(id) === requested && status === "Rejected",
      )
    : undefined;
  return (
    <SubmitExpenseForm
      key={requested ?? "new"}
      expenses={expenses}
      previous={previous}
    />
  );
}

function SubmitExpenseForm({
  expenses,
  previous,
}: {
  expenses: StoredExpense[];
  previous?: StoredExpense;
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const { base, openExpense } = useEmployeeWorkspace();
  const router = useRouter();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const submissionId = useRef<string | undefined>(undefined);
  const pendingSubmission = useRef(false);
  const previousId = previous ? String(previous.id) : undefined;
  const endpoint = `/workspaces/${encodeURIComponent(orgSlug)}/expense-submissions`;
  const [fields, setFields] = useState<Fields>(() => ({
    title: previous?.description ?? "",
    date: calendarDate(previous?.date) ?? reportingDate(),
    category: previous?.category ?? "",
    amount: previous ? String(previous.amount) : "",
    method: previous?.method ?? "",
    project: previous?.project ?? "",
    notes: previous?.notes ?? "",
  }));
  const [receipt, setReceipt] = useState<Receipt | undefined>(() =>
    previous?.receiptName && (previous.receiptId || previous.receiptDataUrl)
      ? {
          kind: "previous",
          name: previous.receiptName,
          size:
            previous.receiptSize ??
            Math.max(
              0,
              Math.floor(
                (previous.receiptDataUrl?.split(",")[1]?.length ?? 0) * 0.75,
              ),
            ),
        }
      : undefined,
  );
  const [categories, setCategories] = useState<string[]>([]);
  const [projects, setProjects] = useState<string[]>([]);
  const [customProject, setCustomProject] = useState(false);
  const [revision, setRevision] = useState<string | null>(null);
  const [resubmitId, setResubmitId] = useState(previousId);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<"draft" | "submit">();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    api<FormData>(endpoint + "/draft")
      .then((data) => {
        if (!active) return;
        setCategories(data.categories);
        setProjects(data.projects);
        setRevision(data.draft?.revision ?? null);
        if (
          data.draft &&
          (!previousId || data.draft.resubmitId === previousId)
        ) {
          setFields(data.draft.fields);
          setResubmitId(data.draft.resubmitId ?? undefined);
          setReceipt(
            data.draft.receipt && { ...data.draft.receipt, kind: "draft" },
          );
        }
        setReady(true);
      })
      .catch((reason) => {
        if (active) setError(errorMessage(reason));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [endpoint, previousId, retry]);

  const recent = [...expenses]
    .sort(
      (a, b) =>
        Date.parse(b.submittedAt ?? b.date) -
        Date.parse(a.submittedAt ?? a.date),
    )
    .slice(0, 4);
  const categoryOptions = [
    ...new Set([...categories, ...(fields.category ? [fields.category] : [])]),
  ];
  const projectOptions = [
    ...new Set([...projects, ...(fields.project ? [fields.project] : [])]),
  ];
  const methodOptions = [
    ...new Set([...methods, ...(fields.method ? [fields.method] : [])]),
  ];
  const disabled = !ready || Boolean(saving);

  function update(key: keyof Fields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    setNotice("");
  }

  function chooseReceipt(file: File | undefined) {
    if (!file || disabled) return;
    if (!supportedTypes.includes(file.type)) {
      setError("Choose a PNG, JPG, or PDF receipt.");
      return;
    }
    if (file.size === 0 || file.size > maxReceiptSize) {
      setError(
        "Choose a receipt that is larger than 0 bytes and no more than 10 MB.",
      );
      return;
    }
    setReceipt({ kind: "upload", name: file.name, size: file.size, file });
    setError("");
    setNotice("");
  }

  async function save(action: "draft" | "submit") {
    if (!ready || pendingSubmission.current) return;
    pendingSubmission.current = true;
    setSaving(action);
    setError("");
    setNotice("");
    try {
      const attachment =
        receipt?.kind === "upload"
          ? {
              kind: "upload",
              name: receipt.name,
              data: await fileData(receipt.file),
            }
          : receipt
            ? { kind: receipt.kind }
            : undefined;
      const payload = { fields, revision, resubmitId, receipt: attachment };
      if (action === "draft") {
        const saved = await api<Draft>(endpoint + "/draft", "PATCH", payload);
        setRevision(saved.revision);
        setReceipt(saved.receipt && { ...saved.receipt, kind: "draft" });
        setNotice("Draft saved.");
        return;
      }
      submissionId.current ??= crypto.randomUUID();
      const submitted = await api<{ id: string }>(endpoint, "POST", {
        ...payload,
        submissionId: submissionId.current,
      });
      await refreshWorkspace();
      router.push(
        `${base}/my-expenses?submitted=${encodeURIComponent(submitted.id)}`,
      );
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      pendingSubmission.current = false;
      setSaving(undefined);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fields.title.trim() && Number(fields.amount) > 0) void save("submit");
    else setError("Enter an expense title and a positive amount.");
  }

  const summary = [
    ["Expense Title", fields.title || "—"],
    [
      "Category",
      fields.category ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5b4276] bg-[#392952] px-2.5 py-0.5">
          <TagIcon aria-hidden="true" />
          {fields.category}
        </span>
      ) : (
        "—"
      ),
    ],
    ["Amount", fields.amount ? employeeMoney(Number(fields.amount)) : "—"],
    ["Payment Method", fields.method || "—"],
    ["Expense Date", formatDate(fields.date)],
    ["Project", fields.project || "—"],
  ] as const;

  return (
    <section className="w-full min-w-0 pb-4">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="flex items-center gap-4 sm:gap-5">
          <span className="grid size-[58px] shrink-0 place-items-center rounded-[13px] bg-[#0d392d] text-[#45e3b6]">
            <UploadSimpleIcon size={31} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-[30px] font-bold leading-tight sm:text-[32px]">
              {resubmitId ? "Resubmit Expense" : "Submit Expense"}
            </h1>
            <p className="mt-0.5 text-[15px] text-white/85 sm:text-[17px]">
              Record a new business expense and submit it for approval.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            data-workspace-button="secondary"
            type="button"
            className={`${actionButton} border border-[#333839]`}
            disabled={disabled}
            onClick={() => void save("draft")}
          >
            <FloppyDiskIcon size={19} aria-hidden="true" />
            {saving === "draft" ? "Saving…" : "Save as Draft"}
          </button>
          <button
            data-workspace-button="primary"
            form={id}
            type="submit"
            className={actionButton}
            disabled={disabled}
          >
            <PaperPlaneTiltIcon size={20} aria-hidden="true" />
            {saving === "submit" ? "Submitting…" : "Submit for Approval"}
          </button>
        </div>
      </header>
      {loading && (
        <p role="status" className="mb-3 text-sm text-white/65">
          Loading your expense form…
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-sm text-red-200"
        >
          {error}
          {!ready && (
            <button
              type="button"
              className="underline"
              onClick={() => {
                setError("");
                setLoading(true);
                setRetry(retry + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mb-3 rounded-lg border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-100"
        >
          {notice}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <form
          id={id}
          onSubmit={submit}
          className={`${panel} min-w-0 p-4 sm:p-5`}
        >
          <h2 className="mb-4 text-[23px] font-bold">Expense Details</h2>
          <fieldset disabled={disabled} className="min-w-0 space-y-4">
            <div className="grid min-w-0 gap-x-6 gap-y-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <Field id={id + "-title"} title="Expense Title" required>
                <div className={fieldFrame}>
                  <FileTextIcon
                    size={21}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <input
                    id={id + "-title"}
                    required
                    maxLength={200}
                    value={fields.title}
                    onChange={(event) =>
                      update("title", event.currentTarget.value)
                    }
                    placeholder="e.g. Client Meeting Travel"
                    className={control}
                  />
                </div>
              </Field>
              <Field id={id + "-date"} title="Expense Date" required>
                <div className={fieldFrame}>
                  <CalendarBlankIcon
                    size={21}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <input
                    id={id + "-date"}
                    type="date"
                    required
                    max={reportingDate()}
                    value={fields.date}
                    onChange={(event) =>
                      update("date", event.currentTarget.value)
                    }
                    className={`${control} [color-scheme:dark]`}
                  />
                </div>
              </Field>
              <Field id={id + "-category"} title="Category" required>
                <div className={fieldFrame}>
                  <TagIcon size={21} aria-hidden="true" className="shrink-0" />
                  <select
                    id={id + "-category"}
                    required
                    value={fields.category}
                    onChange={(event) =>
                      update("category", event.currentTarget.value)
                    }
                    className={`${control} appearance-none pr-5`}
                  >
                    <option value="">Select category</option>
                    {categoryOptions.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <CaretDownIcon
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4"
                  />
                </div>
              </Field>
              <Field id={id + "-amount"} title="Amount (₹)" required>
                <div className={fieldFrame}>
                  <CurrencyInrIcon
                    size={21}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <input
                    id={id + "-amount"}
                    required
                    inputMode="decimal"
                    value={fields.amount}
                    onChange={(event) => {
                      if (
                        /^(?:\d{1,12}(?:\.\d{0,2})?)?$/.test(
                          event.currentTarget.value,
                        )
                      )
                        update("amount", event.currentTarget.value);
                    }}
                    placeholder="Enter amount"
                    className={control}
                  />
                </div>
              </Field>
              <Field id={id + "-method"} title="Payment Method" required>
                <div className={fieldFrame}>
                  <CreditCardIcon
                    size={21}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <select
                    id={id + "-method"}
                    required
                    value={fields.method}
                    onChange={(event) =>
                      update("method", event.currentTarget.value)
                    }
                    className={`${control} appearance-none pr-5`}
                  >
                    <option value="">Select payment method</option>
                    {methodOptions.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <CaretDownIcon
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4"
                  />
                </div>
              </Field>
              <Field id={id + "-project"} title="Project" optional>
                <div className={fieldFrame}>
                  <FolderIcon
                    size={21}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                  <select
                    id={id + "-project"}
                    value={customProject ? "__new" : fields.project}
                    onChange={(event) => {
                      const next = event.currentTarget.value;
                      setCustomProject(next === "__new");
                      update("project", next === "__new" ? "" : next);
                    }}
                    className={`${control} appearance-none pr-5`}
                  >
                    <option value="">Select project</option>
                    {projectOptions.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                    <option value="__new">Enter a project name</option>
                  </select>
                  <CaretDownIcon
                    size={16}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4"
                  />
                </div>
                {customProject && (
                  <input
                    aria-label="Project name"
                    maxLength={120}
                    value={fields.project}
                    onChange={(event) =>
                      update("project", event.currentTarget.value)
                    }
                    placeholder="Project name"
                    className={`${fieldFrame} mt-2 w-full text-[16px] outline-none`}
                  />
                )}
              </Field>
            </div>
            <Field id={id + "-notes"} title="Description" optional>
              <textarea
                id={id + "-notes"}
                maxLength={500}
                rows={4}
                value={fields.notes}
                onChange={(event) => update("notes", event.currentTarget.value)}
                placeholder="Add details about this expense..."
                aria-describedby={id + "-description-count"}
                className="block min-h-[112px] w-full resize-y rounded-[10px] border border-[#2d3132] bg-[#1c1f20] px-4 py-3 text-[16px] outline-none placeholder:text-[#b5bbbe] focus:border-[#1ec79b]"
              />
              <p
                id={id + "-description-count"}
                className="mt-1 text-right text-[13px] text-[#b5bbbe]"
              >
                {fields.notes.length} / 500
              </p>
            </Field>
            <div>
              <div className="mb-2 flex items-center gap-2 text-[16px] font-semibold">
                Attachments <InfoIcon size={16} aria-hidden="true" />
              </div>
              <div
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  chooseReceipt(event.dataTransfer.files[0]);
                }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-dashed border-[#555b5d] bg-[#171a1b] p-4"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="grid h-[52px] w-[66px] shrink-0 place-items-center rounded-[10px] bg-[#282c2d]">
                    <CloudArrowUpIcon size={31} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[16px] font-semibold">
                      Upload receipt or invoice
                    </p>
                    <p
                      id={id + "-receipt-help"}
                      className="mt-0.5 text-[13px] text-[#b6bdbf]"
                    >
                      PNG, JPG, PDF (Max 10 MB per file)
                    </p>
                  </div>
                </div>
                <input
                  ref={fileInput}
                  tabIndex={-1}
                  type="file"
                  accept=".png,.jpg,.jpeg,.pdf"
                  aria-label="Expense receipt"
                  className="sr-only"
                  onChange={(event) => {
                    chooseReceipt(event.currentTarget.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
                <button
                  data-workspace-button="secondary"
                  type="button"
                  aria-describedby={id + "-receipt-help"}
                  className={`${actionButton} border border-[#333839]`}
                  onClick={() => fileInput.current?.click()}
                >
                  <PaperclipIcon size={18} aria-hidden="true" />
                  Choose File
                </button>
              </div>
              {receipt && (
                <div className="mt-3 flex items-center gap-3 rounded-[10px] border border-[#2d3132] bg-[#1c1f20] px-4 py-2.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-[#b94857]">
                    {receipt.name.toLowerCase().endsWith(".pdf") ? (
                      <FilePdfIcon size={24} aria-hidden="true" />
                    ) : (
                      <FileTextIcon size={24} aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-all text-[15px] font-semibold">
                      {receipt.name}
                    </p>
                    <p className="text-[13px] text-[#b5bbbe]">
                      {fileSize(receipt.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => {
                      setReceipt(undefined);
                      setNotice("");
                    }}
                    className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-white/10"
                  >
                    <XIcon size={16} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </fieldset>
        </form>

        <aside className="min-w-0 space-y-4">
          <section className={`${panel} p-4 sm:p-5`}>
            <h2 className="mb-3 flex items-center gap-3 text-[22px] font-bold">
              <span className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-[#104b39] text-[#4ce5b7]">
                <CalculatorIcon size={22} aria-hidden="true" />
              </span>
              Submission Summary
            </h2>
            <dl className="divide-y divide-white/[0.09] text-[15px]">
              {summary.map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] gap-3 px-0.5 py-2"
                >
                  <dt className="text-[#bfc5c7]">{label}</dt>
                  <dd className="min-w-0 break-words font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className={`${panel} p-4 sm:p-5`}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[22px] font-bold">Recent Expenses</h2>
              <Link
                href={`${base}/my-expenses`}
                className="inline-flex items-center gap-1.5 text-[15px] text-[#51dbb1] hover:underline"
              >
                View All <ArrowRightIcon size={17} aria-hidden="true" />
              </Link>
            </div>
            {recent.length ? (
              <ul className="divide-y divide-white/[0.08]">
                {recent.map((item, index) => {
                  const status = employeeExpenseStatus(item);
                  const Icon = /travel|transport/i.test(item.category)
                    ? CarIcon
                    : /software|cloud/i.test(item.category)
                      ? CloudIcon
                      : SuitcaseIcon;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => openExpense(item)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-1 py-3 text-left transition hover:bg-white/[0.05] sm:gap-3.5 sm:px-2"
                      >
                        <span
                          className={`grid size-11 shrink-0 place-items-center rounded-[10px] ${recentColors[index]}`}
                        >
                          <Icon size={22} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold">
                            {item.description}
                          </span>
                          <span className="block text-[13px] text-[#bfc5c7]">
                            {formatDate(item.date)}
                          </span>
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-[14px] font-semibold">
                          {employeeMoney(item.amount)}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] ${statusColors[status]}`}
                        >
                          {status}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-5 text-[15px] text-[#bfc5c7]">
                Your submitted expenses will appear here.
              </p>
            )}
          </section>
        </aside>
      </div>
    </section>
  );
}
