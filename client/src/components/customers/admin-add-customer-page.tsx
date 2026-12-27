"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  saveCustomers,

  readCustomers,
  readCustomerSummary,
  initialCustomers,
  initialCustomerSummary,
  type CustomerStatus,
  type StoredCustomer,
} from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";

type FormValues = {
  legalName: string;
  displayName: string;
  industry: string;
  status: CustomerStatus;
  contact: string;
  role: string;
  email: string;
  phone: string;
  gstin: string;
  panNumber: string;
  currency: string;
  paymentTerms: string;
  billingAddress: string;
  city: string;
  pinCode: string;
  notes: string;
  autoPaymentReminders: boolean;
};

const blankForm: FormValues = {
  legalName: "",
  displayName: "",
  industry: "",
  status: "Active",
  contact: "",
  role: "",
  email: "",
  phone: "",
  gstin: "",
  panNumber: "",
  currency: "INR (₹)",
  paymentTerms: "Net 30 Days",
  billingAddress: "",
  city: "",
  pinCode: "",
  notes: "",
  autoPaymentReminders: true,
};
const baseField =
  "mt-1.5 h-[35px] w-full rounded-lg border border-white/[.14] bg-[#17191a] px-3 text-[14px] text-white outline-none transition placeholder:text-white/35 focus:border-[#3bc99a] focus:ring-1 focus:ring-[#3bc99a]/30";
const labelStyle = "block text-[14px] font-medium text-white/90";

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
      className={`relative h-[22px] w-[40px] shrink-0 rounded-full transition ${checked ? "bg-[#20b987]" : "bg-white/20"}`}
    >
      <span
        className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[21px]" : "left-[3px]"}`}
      />
    </button>
  );
}

export default function AdminAddCustomerPage({
  workspace = "admin",
}: {
  workspace?: "admin" | "owner";
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>();
  const router = useRouter();
  const base = `/${encodeURIComponent(orgSlug)}/${workspace}`;
  const draftKey = `founder-os-customer-draft-${orgSlug}`;
  const [form, setForm] = useState<FormValues>(blankForm);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [gstState, setGstState] = useState<"idle" | "valid" | "invalid">(
    "idle",
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(draftKey);
        if (saved)
          setForm({
            ...blankForm,
            ...(JSON.parse(saved) as Partial<FormValues>),
          });
      } catch {
        window.localStorage.removeItem(draftKey);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey]);

  const location = form.city.trim() || "—";
  const billing = useMemo(
    () =>
      `${form.paymentTerms || "Payment terms"} • ${form.currency || "Currency"}`,
    [form.paymentTerms, form.currency],
  );
  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  function verifyGstin() {
    const value = form.gstin.trim().toUpperCase();
    const valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(
      value,
    );
    setGstState(valid ? "valid" : "invalid");
    if (!value) setError("Enter a GSTIN before checking its format.");
    else
      setError(
        valid
          ? ""
          : "GSTIN should be 15 characters and follow the Indian GSTIN format.",
      );
  }

  function saveDraft() {
    window.localStorage.setItem(draftKey, JSON.stringify(form));
    setNotice("Draft saved on this device.");
    setError("");
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !form.legalName.trim() ||
      !form.displayName.trim() ||
      !form.contact.trim() ||
      !form.email.trim()
    ) {
      setError(
        "Company name, display name, primary contact, and work email are required.",
      );
      return;
    }
    setSaving(true);
    const customer: StoredCustomer = {
      id: `CUS-${Date.now()}`,
      company: form.displayName.trim(),
      legalName: form.legalName.trim(),
      contact: form.contact.trim(),
      role: form.role.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      billingCity: form.city.trim(),
      billingAddress: form.billingAddress.trim(),
      pinCode: form.pinCode.trim(),
      industry: form.industry.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      panNumber: form.panNumber.trim().toUpperCase(),
      currency: form.currency,
      paymentTerms: form.paymentTerms,
      autoPaymentReminders: form.autoPaymentReminders,
      notes: form.notes.trim(),
      totalBilled: 0,
      outstanding: 0,
      paidInvoices: 0,
      overdueInvoices: 0,
      status: form.status,
    };
    const customers = readCustomers(initialCustomers);
    const persisted = await saveCustomers([customer, ...customers]);
    setSaving(false);
    if (!persisted) return;

    window.localStorage.removeItem(draftKey);
    router.push(`${base}/customers`);
  }

  const pageContent = (
    <div className="w-full min-w-0 px-3 pb-6 pt-2.5 sm:px-3.5">
      {workspace === "admin" && (
      <div className="mb-4 flex items-center gap-2 text-[12px] text-white/60">
        <Link href={`${base}/dashboard`} className="hover:text-white">
          Dashboard
        </Link>
        <span>/</span>
        <Link href={`${base}/customers`} className="hover:text-white">
          Customers
        </Link>
        <span>/</span>
        <span className="text-white">Add Customer</span>
      </div>
      )}
      {workspace === "admin" && (
      <div className="mb-5 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="flex items-center gap-4">
          <Link
            data-workspace-button="secondary"
            href={`${base}/customers`}
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-white/[.15] bg-white/[.04] px-3 text-[14px] hover:bg-white/[.09]"
          >
            <span aria-hidden="true">←</span> Back to Customers
          </Link>
          <div>
            <h1 className="text-[24px] font-bold leading-tight">
              Add Customer
            </h1>
            <p className="mt-0.5 text-[14px] text-white/65">
              Create a new client profile, register Indian GST details, and set
              default billing terms.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 justify-end gap-2">
          <button
            data-workspace-button="secondary"
            type="button"
            onClick={saveDraft}
            className="h-9 rounded-lg border border-white/[.15] bg-white/[.045] px-3 text-[13px] hover:bg-white/[.1]"
          >
            Save as Draft
          </button>
          <button
            data-workspace-button="primary"
            type="submit"
            form="add-customer-form"
            className="h-9 rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 text-[13px] font-medium shadow-[0_2px_12px_rgba(20,185,130,.18)] hover:brightness-110"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save Customer"}
          </button>
        </div>
      </div>
      )}
      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center justify-between rounded-lg border border-emerald-400/20 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"
        >
          {notice}
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
        >
          {error}
        </p>
      )}
      <form
        id="add-customer-form"
        onSubmit={saveCustomer}
        className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.72fr)_minmax(330px,.95fr)]"
      >
        <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 shadow-[0_10px_28px_rgba(0,0,0,.16)] sm:p-[17px]">
          <h2 className="mb-5 text-[18px] font-semibold">
            Company &amp; Contact Information
          </h2>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <label className={labelStyle}>
              Company / Legal Name
              <input
                className={baseField}
                value={form.legalName}
                onChange={(e) => update("legalName", e.target.value)}
                placeholder="Enter registered company name"
                required
              />
            </label>
            <label className={labelStyle}>
              Display Name
              <input
                className={baseField}
                value={form.displayName}
                onChange={(e) => update("displayName", e.target.value)}
                placeholder="Name shown in your workspace"
                required
              />
            </label>
            <label className={labelStyle}>
              Industry / Segment
              <select
                className={baseField}
                value={form.industry}
                onChange={(e) => update("industry", e.target.value)}
              >
                <option value="">Select an industry</option>
                {[
                  "FinTech & Payments",
                  "Enterprise SaaS",
                  "Technology",
                  "Retail & Commerce",
                  "Professional Services",
                  "Healthcare",
                  "Other",
                ].map((industry) => (
                  <option key={industry}>{industry}</option>
                ))}
              </select>
            </label>
            <label className={labelStyle}>
              Account Status
              <select
                className={baseField}
                value={form.status}
                onChange={(e) =>
                  update("status", e.target.value as CustomerStatus)
                }
              >
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Follow-up</option>
                <option value="Inactive">Archived</option>
              </select>
            </label>
            <label className={labelStyle}>
              Primary Contact Name
              <input
                className={baseField}
                value={form.contact}
                onChange={(e) => update("contact", e.target.value)}
                placeholder="Full name"
                required
              />
            </label>
            <label className={labelStyle}>
              Designation
              <input
                className={baseField}
                value={form.role}
                onChange={(e) => update("role", e.target.value)}
                placeholder="Contact's job title"
              />
            </label>
            <label className={labelStyle}>
              Work Email
              <input
                className={baseField}
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                placeholder="name@company.com"
                required
              />
            </label>
            <label className={labelStyle}>
              Phone Number
              <input
                className={baseField}
                type="tel"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
                placeholder="+91 00000 00000"
              />
            </label>
            <label className={`${labelStyle} sm:col-span-2`}>
              Billing Address
              <input
                className={baseField}
                value={form.billingAddress}
                onChange={(e) => update("billingAddress", e.target.value)}
                placeholder="Street address, building, and area"
              />
            </label>
            <label className={labelStyle}>
              City &amp; State
              <input
                className={baseField}
                value={form.city}
                onChange={(e) => update("city", e.target.value)}
                placeholder="Bengaluru, Karnataka"
              />
            </label>
            <label className={labelStyle}>
              PIN Code
              <input
                className={baseField}
                inputMode="numeric"
                value={form.pinCode}
                onChange={(e) => update("pinCode", e.target.value)}
                placeholder="560001"
              />
            </label>
            <label className={`${labelStyle} sm:col-span-2`}>
              Internal Notes
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
                placeholder="Add any internal onboarding or billing notes..."
                className="mt-1.5 min-h-[67px] w-full resize-y rounded-lg border border-white/[.14] bg-[#17191a] px-3 py-2 text-[14px] text-white outline-none placeholder:text-white/35 focus:border-[#3bc99a] focus:ring-1 focus:ring-[#3bc99a]/30"
              />
            </label>
          </div>
        </section>
        <div className="space-y-3">
          <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 sm:p-[17px]">
            <h2 className="mb-4 text-[18px] font-semibold">
              Tax &amp; Billing Preferences
            </h2>
            <div className="grid grid-cols-[minmax(90px,.85fr)_minmax(0,1fr)] items-end gap-x-3 gap-y-3">
              <div className="col-span-2 grid grid-cols-2 items-end gap-3">
                <label className={labelStyle}>
                  GSTIN
                  <input
                    maxLength={15}
                    value={form.gstin}
                    onChange={(e) => {
                      update("gstin", e.target.value.toUpperCase());
                      setGstState("idle");
                    }}
                    placeholder="15 character GSTIN"
                    className={`${baseField} ${gstState === "valid" ? "border-emerald-400/70" : gstState === "invalid" ? "border-rose-400/70" : ""}`}
                  />
                </label>
                <button
                  type="button"
                  onClick={verifyGstin}
                  className={`mb-[2px] inline-flex h-8 items-center justify-center gap-1 text-[13px] ${gstState === "valid" ? "text-emerald-300" : "text-emerald-300/80 hover:text-emerald-200"}`}
                >
                  <span>{gstState === "valid" ? "✓" : "◉"}</span>
                  {gstState === "valid" ? "Format verified" : "Verify GSTIN"}
                </button>
              </div>
              <label className={labelStyle}>
                PAN Number
                <input
                  maxLength={10}
                  value={form.panNumber}
                  onChange={(e) =>
                    update("panNumber", e.target.value.toUpperCase())
                  }
                  placeholder="ABCDE1234F"
                  className={baseField}
                />
              </label>
              <label className={labelStyle}>
                Default Currency
                <select
                  value={form.currency}
                  onChange={(e) => update("currency", e.target.value)}
                  className={baseField}
                >
                  <option>INR (₹)</option>
                  <option>USD ($)</option>
                  <option>EUR (€)</option>
                  <option>GBP (£)</option>
                </select>
              </label>
              <label className={labelStyle}>
                Payment Terms
                <select
                  value={form.paymentTerms}
                  onChange={(e) => update("paymentTerms", e.target.value)}
                  className={baseField}
                >
                  <option>Net 15 Days</option>
                  <option>Net 30 Days</option>
                  <option>Net 45 Days</option>
                  <option>Net 60 Days</option>
                  <option>Due on Receipt</option>
                </select>
              </label>
              <div className="col-span-2 flex items-center justify-between gap-3 pt-0.5">
                <span className={labelStyle}>Auto Payment Reminders</span>
                <Toggle
                  checked={form.autoPaymentReminders}
                  onChange={(value) => update("autoPaymentReminders", value)}
                  label="Auto payment reminders"
                />
              </div>
            </div>
          </section>
          <section className="rounded-[12px] border border-white/[.13] bg-gradient-to-br from-[#1b1d1e] to-[#171819] p-4 sm:p-[17px]">
            <h2 className="mb-5 text-[18px] font-semibold">
              Customer Onboarding Summary
            </h2>
            <dl className="space-y-2.5 text-[14px]">
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Company</dt>
                <dd className="max-w-[65%] truncate text-right">
                  {form.legalName || "Company legal name"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Primary Contact</dt>
                <dd className="max-w-[65%] truncate text-right">
                  {form.contact || "Contact name"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Location</dt>
                <dd className="max-w-[65%] truncate text-right">{location}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Billing Terms</dt>
                <dd className="max-w-[65%] truncate text-right">{billing}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/60">Status</dt>
                <dd>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[12px] ${form.status === "Active" ? "bg-emerald-500/20 text-emerald-300" : form.status === "Inactive" ? "bg-white/10 text-white/70" : "bg-amber-500/20 text-amber-200"}`}
                  >
                    {form.status === "Overdue"
                      ? "Follow-up"
                      : form.status === "Inactive"
                        ? "Archived"
                        : form.status}
                  </span>
                </dd>
              </div>
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <Link
                data-workspace-button="secondary"
                href={`${base}/customers`}
                className="inline-flex h-9 items-center rounded-lg border border-white/[.15] px-3 text-[13px] hover:bg-white/[.07]"
              >
                Cancel
              </Link>
              <button
                data-workspace-button="primary"
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 text-[13px] font-medium hover:brightness-110 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save Customer"}
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
  if (workspace === "owner") {
    return (
      <OwnerWorkspacePage
        activePage="Customers"
        title="Add Customer"
        description="Create a new client profile, register Indian GST details, and set default billing terms."
        breadcrumbExtra="Add Customer"
        actions={
          <>
            <button data-workspace-button="secondary" type="button" onClick={saveDraft} className="h-9 rounded-lg border border-white/[.15] bg-white/[.045] px-3 text-[13px] hover:bg-white/[.1]">Save as Draft</button>
            <button data-workspace-button="primary" type="submit" form="add-customer-form" className="h-9 rounded-lg bg-gradient-to-r from-[#24bd8d] to-[#16a97b] px-3 text-[13px] font-medium hover:brightness-110 disabled:opacity-60" disabled={saving}>{saving ? "Saving…" : "Save Customer"}</button>
          </>
        }
        contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[28px] lg:py-[10px]"
      >
        {pageContent}
      </OwnerWorkspacePage>
    );
  }
  return pageContent;
}
