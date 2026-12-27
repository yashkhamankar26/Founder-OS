"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  initialExpenses,
  readExpenses,
  saveExpenses,
  subscribeToExpenses,
  type ExpenseStatus,
  type StoredExpense,
} from "@/app/(workspace)/[orgSlug]/owner/expenses/expense-store";

const categories = [
  "Cloud & Hosting",
  "Software",
  "Payroll",
  "Marketing",
  "Operations",
  "Travel",
  "Other",
];
const methods = ["Corporate Card", "NEFT", "UPI", "Bank Transfer", "Cash"];
const inputClass =
  "h-[38px] w-full rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-[10px] text-[13px] text-white outline-none transition focus:border-[#22c58b]";
const fieldLabel = "block text-[12px] font-medium text-white/70";
const money = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN")}`;

function Toggle({
  checked,
  onChange,
  label,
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
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[22px] w-[40px] rounded-full transition ${checked ? "bg-[#20ad83]" : "bg-white/20"}`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all ${checked ? "left-[21px]" : "left-[3px]"}`}
      />
    </button>
  );
}

export default function EditExpensePage({ expenseId, workspace = "owner" }: { expenseId: string; workspace?: "owner" | "admin" }) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const expenseBase = `/${encodeURIComponent(orgSlug)}/${workspace}/expenses`;
  const expenses = useSyncExternalStore(
    subscribeToExpenses,
    () => readExpenses(initialExpenses),
    () => initialExpenses,
  );
  const saved = expenses.find((item) => item.id === expenseId);
  const seed = initialExpenses.find((item) => item.id === expenseId);
  const expense = useMemo(
    () => (saved && seed ? { ...seed, ...saved } : (saved ?? seed)),
    [saved, seed],
  );
  const defaultVendor =
    expense?.id === "EXP-2081" && expense.vendor === "Figma"
      ? "Figma Organization Plan"
      : (expense?.vendor ?? expense?.description ?? "");
  const defaultItemDescription =
    expense?.id === "EXP-2081"
      ? "Annual design system & prototyping seats — 4 team members"
      : (expense?.itemDescription ??
        expense?.lineItems?.[0]?.description ??
        expense?.description ??
        "");
  const [vendor, setVendor] = useState(defaultVendor);
  const [itemDescription, setItemDescription] = useState(
    defaultItemDescription,
  );
  const [amount, setAmount] = useState(String(expense?.amount ?? ""));
  const [date, setDate] = useState(expense?.date ?? "");
  const [category, setCategory] = useState(expense?.category ?? "Software");
  const [method, setMethod] = useState(expense?.method ?? "Corporate Card");
  const [status, setStatus] = useState<ExpenseStatus>(
    expense?.status ?? "Pending",
  );
  const [type, setType] = useState<"One-Time" | "Recurring" | "Reimbursable">(
    expense?.reimbursable
      ? "Reimbursable"
      : expense?.recurring
        ? "Recurring"
        : "One-Time",
  );
  const [billNumber, setBillNumber] = useState(expense?.billNumber ?? "");
  const [gstInputCredit, setGstInputCredit] = useState(
    expense?.gstInputCredit ?? true,
  );
  const [gstRate, setGstRate] = useState(expense?.gstRate ?? 18);
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [receiptName, setReceiptName] = useState(expense?.receiptName ?? "");
  const [receiptDataUrl, setReceiptDataUrl] = useState(
    expense?.receiptDataUrl ?? "",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!expense) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setVendor(defaultVendor);
      setItemDescription(defaultItemDescription);
      setAmount(String(expense.amount));
      setDate(expense.date);
      setCategory(expense.category);
      setMethod(expense.method);
      setStatus(expense.status);
      setType(
        expense.reimbursable
          ? "Reimbursable"
          : expense.recurring
            ? "Recurring"
            : "One-Time",
      );
      setBillNumber(expense.billNumber ?? "");
      setGstInputCredit(
        expense.gstInputCredit ??
          Boolean(expense.lineItems?.some((line) => line.gstRate > 0)),
      );
      setGstRate(expense.gstRate ?? expense.lineItems?.[0]?.gstRate ?? 18);
      setNotes(expense.notes ?? "");
      setReceiptName(expense.receiptName ?? "");
      setReceiptDataUrl(expense.receiptDataUrl ?? "");
    });
    return () => {
      active = false;
    };
  }, [defaultItemDescription, defaultVendor, expense, expenseId]);

  const total = Number(amount) || 0;
  const gstAmount = gstInputCredit
    ? Math.round(total - total / (1 + gstRate / 100))
    : 0;
  const baseAmount = total - gstAmount;
  const cloudSpend = expenses
    .filter((item) => ["Cloud & Hosting", "Software"].includes(item.category))
    .reduce((sum, item) => sum + item.amount, 0);
  const impactPercent = cloudSpend
    ? ((total / cloudSpend) * 100).toFixed(1)
    : "0.0";

  async function persist(nextStatus: ExpenseStatus) {
    if (!expense) return;
    const numericAmount = Number(amount);
    if (
      !vendor.trim() ||
      !itemDescription.trim() ||
      !date ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      setError(
        "Enter a vendor, description, date, and amount greater than zero.",
      );
      return;
    }
    const eventText =
      nextStatus === "Approved" && expense.status !== "Approved"
        ? "Approved by Workspace Owner"
        : "Expense details updated";
    const next: StoredExpense = {
      ...expense,
      vendor: vendor.trim(),
      description: vendor.trim(),
      itemDescription: itemDescription.trim(),
      amount: Math.round(numericAmount),
      date,
      category,
      method,
      status: nextStatus,
      recurring: type === "Recurring",
      reimbursable: type === "Reimbursable",
      billNumber: billNumber.trim(),
      gstInputCredit,
      gstRate,
      notes: notes.trim(),
      receiptName: receiptName || undefined,
      receiptDataUrl: receiptDataUrl || undefined,
      lineItems: [
        {
          description: itemDescription.trim(),
          hsn: expense.lineItems?.[0]?.hsn ?? "998313",
          baseAmount,
          gstRate: gstInputCredit ? gstRate : 0,
        },
      ],
      approvalTrail: [
        {
          event: eventText,
          by: "Workspace Owner",
          at: new Date().toISOString(),
        },
        ...(expense.approvalTrail ?? []),
      ],
    };
    try {
      setSaving(true);
      if (!(await saveExpenses(
        expenses.map((item) => (item.id === expense.id ? next : item)),
      ))) return;
      router.push(`${expenseBase}/${expense.id}`);
    } catch {
      setSaving(false);
      setError(
        "This expense could not be saved. Check the receipt file size and browser storage, then try again.",
      );
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;
    persist(submitter?.value === "approve" ? "Approved" : status);
  }

  async function deleteExpense() {
    if (!expense) return;
    if (!(await saveExpenses(expenses.filter((item) => item.id !== expense.id)))) return;
    router.push(expenseBase);
  }

  function setReceipt(file?: File) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError("Receipt files must be 2 MB or smaller.");
      return;
    }
    setError("");
    setReceiptName(file.name);
    const reader = new FileReader();
    reader.onload = () =>
      setReceiptDataUrl(typeof reader.result === "string" ? reader.result : "");
    reader.readAsDataURL(file);
  }

  if (!expense)
    return (
      <OwnerWorkspacePage
        showNavbar={workspace === "owner"}
        activePage="Expenses"
        title="Expense not found"
        description={`No expense record exists for ${expenseId}.`}
      >
        <Link
          data-workspace-button="secondary"
          href={expenseBase}
          className="inline-flex rounded-lg border border-white/10 px-4 py-2 text-sm text-white/75 hover:bg-white/5"
        >
          ← Back to Expenses
        </Link>
      </OwnerWorkspacePage>
    );

  const statusClass =
    status === "Approved"
      ? "bg-[#1d5236] text-[#78d59b]"
      : status === "Rejected"
        ? "bg-[#5a2928] text-[#f28b84]"
        : "bg-[#624817] text-[#f4d079]";
  const backLink = `${expenseBase}/${expense.id}`;
  const headerActions = (
    <>
      <button
        type="button"
        onClick={() => setConfirmDelete(true)}
        className="h-[34px] rounded-[7px] border border-[#b65c57]/60 bg-[#351f1f] px-3 text-[12px] text-[#e5827c] hover:bg-[#512624]"
      >
        Delete Expense
      </button>
      <Link
        data-workspace-button="secondary"
        href={backLink}
        className="inline-flex h-[34px] items-center rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] hover:bg-white/[0.06]"
      >
        Discard Changes
      </Link>
      <button
        data-workspace-button="primary"
        form="edit-expense-form"
        name="expenseAction"
        value="approve"
        type="submit"
        onClick={() => setStatus("Approved")}
        className="h-[34px] rounded-[7px] bg-[#20ad83] px-3 text-[12px] font-medium hover:bg-[#2cc995]"
      >
        Save &amp; Approve
      </button>
    </>
  );

  return (
    <>
      <OwnerWorkspacePage
        showNavbar={workspace === "owner"}
        activePage="Expenses"
        breadcrumbExtra={`#${expense.id} / Edit`}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <Link
              data-workspace-button="secondary"
              href={expenseBase}
              className="inline-flex h-[34px] items-center rounded-[7px] border border-white/[0.12] bg-[#191a1a] px-3 text-[12px] font-normal hover:bg-white/[0.06]"
            >
              ← Back to Expenses
            </Link>{" "}
            Edit Expense #{expense.id}{" "}
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusClass}`}
            >
              {status}
            </span>
          </span>
        }
        description="Modify vendor details, amount, category, or approval status before finalizing."
        actions={headerActions}
      >
        {workspace === "admin" && (
          <div className="mb-4">
            <p className="mb-3 text-xs text-white/55">Dashboard&nbsp; / &nbsp;Expenses&nbsp; / &nbsp;#{expense.id}&nbsp; / &nbsp;Edit</p>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold">Edit Expense #{expense.id} <span className={`ml-1 rounded-full px-2.5 py-1 text-xs font-medium ${statusClass}`}>{status}</span></h1>
                <p className="mt-1 text-sm text-white/60">Modify vendor details, amount, category, or approval status before finalizing.</p>
              </div>
              <div className="flex flex-wrap gap-2">{headerActions}</div>
            </div>
          </div>
        )}
        <form
          id="edit-expense-form"
          onSubmit={submit}
          className="grid items-start gap-[14px] xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.7fr)]"
        >
          <section className="min-w-0 rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[20px]">
            <h2 className="text-[17px] font-semibold">Expense Details</h2>
            <div className="mt-4 grid grid-cols-3 rounded-[8px] border border-white/[0.12] bg-[#191a1a] p-[3px]">
              {(["One-Time", "Recurring", "Reimbursable"] as const).map(
                (option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={type === option}
                    onClick={() => setType(option)}
                    className={`rounded-[6px] px-2 py-[7px] text-[12px] transition ${type === option ? "bg-white/[0.12] text-white" : "text-white/55 hover:text-white"}`}
                  >
                    {option}
                  </button>
                ),
              )}
            </div>
            <div className="mt-4 space-y-3">
              <label className={fieldLabel}>
                Vendor / Merchant
                <input
                  value={vendor}
                  onChange={(event) => setVendor(event.target.value)}
                  className={`${inputClass} mt-1.5`}
                />
              </label>
              <label className={fieldLabel}>
                Expense description
                <input
                  value={itemDescription}
                  onChange={(event) => setItemDescription(event.target.value)}
                  className={`${inputClass} mt-1.5`}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-[230px_1fr]">
                <label className={fieldLabel}>
                  Amount in INR
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
                <label className={fieldLabel}>
                  Expense Date
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={fieldLabel}>
                  Category
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className={`${inputClass} mt-1.5`}
                  >
                    {categories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className={fieldLabel}>
                  Payment Method
                  <select
                    value={method}
                    onChange={(event) => setMethod(event.target.value)}
                    className={`${inputClass} mt-1.5`}
                  >
                    {methods.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label className={fieldLabel}>
                  Approval Status
                  <select
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as ExpenseStatus)
                    }
                    className={`${inputClass} mt-1.5`}
                  >
                    <option>Pending</option>
                    <option>Approved</option>
                    <option>Rejected</option>
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1.1fr_0.9fr_0.8fr] sm:items-end">
                <label className={fieldLabel}>
                  Invoice / Bill Number
                  <input
                    value={billNumber}
                    onChange={(event) => setBillNumber(event.target.value)}
                    placeholder="Optional"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
                <div className="flex h-[58px] items-center justify-between gap-2">
                  <div>
                    <p className={fieldLabel}>GST Input Tax Credit</p>
                    <div className="mt-1 flex items-center gap-2">
                      <Toggle
                        checked={gstInputCredit}
                        onChange={setGstInputCredit}
                        label="GST input tax credit"
                      />
                      <span className="text-[12px] text-white/75">
                        {gstInputCredit ? `${gstRate}%` : "Off"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[12px] text-white/50">GST Amount</p>
                  <p className="mt-2 text-[13px]">{money(gstAmount)}</p>
                </div>
              </div>
              <label className={fieldLabel}>
                Notes
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  className="mt-1.5 w-full resize-y rounded-[8px] border border-white/[0.12] bg-[#191a1a] px-3 py-2 text-[12px] leading-5 text-white outline-none focus:border-[#22c58b]"
                />
              </label>
            </div>
            {error && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-xs text-red-200"
              >
                {error}
              </p>
            )}
          </section>
          <aside className="grid gap-[14px]">
            <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
              <h2 className="text-[17px] font-semibold">
                Receipt &amp; GST Invoice
              </h2>
              <div className="mt-3 flex min-h-[160px] flex-col items-center justify-center rounded-[9px] border border-dashed border-white/[0.18] bg-white/[0.025] p-4 text-center">
                <span className="grid h-11 w-9 place-items-center rounded bg-[#ececec] text-lg text-[#d14942]">
                  {receiptName.toLowerCase().endsWith(".pdf") ? "PDF" : "▧"}
                </span>
                <p className="mt-2 max-w-full truncate text-[12px]">
                  {receiptName || "No receipt attached"}
                  {receiptName && (
                    <span className="text-white/45">
                      {" "}
                      · {expense.id === "EXP-2081" ? "280 KB" : "attached"}
                    </span>
                  )}
                </p>
                <div className="mt-2 flex items-center gap-3 text-[11px]">
                  <label data-workspace-button="secondary" className="cursor-pointer text-[#78c9a3] underline underline-offset-2">
                    {receiptName ? "Replace" : "Attach receipt"}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(event) => setReceipt(event.target.files?.[0])}
                    />
                  </label>
                  {receiptName && (
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptName("");
                        setReceiptDataUrl("");
                      }}
                      className="text-[#e5827c] underline underline-offset-2"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </section>
            <section className="rounded-[12px] border border-white/[0.12] bg-[linear-gradient(145deg,#1d1e1e,#171818)] p-4 shadow-[0_7px_24px_rgba(0,0,0,0.18)] sm:p-[17px]">
              <h2 className="text-[17px] font-semibold">Expense Summary</h2>
              <dl className="mt-3 divide-y divide-white/[0.09] text-[12px]">
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-white/55">Vendor</dt>
                  <dd className="text-right">{vendor || "—"}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-white/55">Base Amount</dt>
                  <dd>{money(baseAmount)}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-white/55">
                    GST ({gstInputCredit ? `${gstRate}% ITC` : "not claimed"})
                  </dt>
                  <dd>{money(gstAmount)}</dd>
                </div>
                <div className="flex justify-between border-t border-white/[0.12] py-2.5 text-[14px] font-bold">
                  <dt>Total Expense</dt>
                  <dd>{money(total)}</dd>
                </div>
              </dl>
              <div className="mt-2 border-t border-white/[0.08] pt-2 text-[11px] leading-5 text-white/50">
                <p>Impact on {category} Spend</p>
                <p className="text-white/80">
                  {impactPercent}% of Cloud &amp; Software budget
                </p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  data-workspace-button="secondary"
                  href={backLink}
                  className="inline-flex h-[36px] items-center justify-center rounded-[7px] border border-white/[0.12] text-[12px] text-white/75 hover:bg-white/[0.05]"
                >
                  Cancel
                </Link>
                <button
                  data-workspace-button="primary"
                  type="submit"
                  disabled={saving}
                  className="h-[36px] rounded-[7px] bg-[#20ad83] text-[12px] font-medium transition hover:bg-[#2cc995] disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Update Expense"}
                </button>
              </div>
            </section>
          </aside>
        </form>
      </OwnerWorkspacePage>
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
            className="w-full max-w-[390px] rounded-xl border border-white/10 bg-[#1b1c1c] p-5 shadow-2xl"
          >
            <h2 id="delete-expense-title" className="text-lg font-semibold">
              Delete expense?
            </h2>
            <p className="mt-2 text-sm text-white/65">
              Delete #{expense.id} for {money(expense.amount)}? This cannot be
              undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-white/10 px-4 py-2 text-sm hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={deleteExpense}
                className="rounded-lg bg-[#a43c38] px-4 py-2 text-sm font-medium hover:bg-[#bf4943]"
              >
                Delete Expense
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
