"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import {
  initialCustomerSummary,
  initialCustomers,
  readCustomerSummary,
  readCustomers,

  saveCustomers,
  subscribeToCustomers,
  type CustomerStatus,
  type StoredCustomer,
} from "@/app/(workspace)/[orgSlug]/owner/customers/customer-store";

const panel =
  "rounded-xl border border-white/[0.14] bg-[linear-gradient(145deg,#1b1d1f,#151718)] shadow-[0_7px_22px_rgba(0,0,0,.2)]";
const input =
  "mt-1.5 h-[35px] w-full rounded-lg border border-white/[0.14] bg-[#252729] px-3 text-sm text-white outline-none transition focus:border-[#35c99a] focus:ring-1 focus:ring-[#35c99a]/30";
const money = (amount: number) =>
  "₹" + Math.round(amount).toLocaleString("en-IN");
type Form = {
  legalName: string;
  company: string;
  industry: string;
  status: CustomerStatus;
  contact: string;
  role: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pin: string;
  gstin: string;
  pan: string;
  currency: string;
  terms: string;
  reminders: boolean;
  notes: string;
};
function makeForm(c: StoredCustomer): Form {
  const parts = (c.billingAddress || "").split(",").map((x) => x.trim()),
    pin = parts[parts.length - 1]?.match(/^\d{6}$/)?.[0] || "";
  return {
    legalName:
      c.legalName ||
      (c.company.endsWith("Ltd.") ? c.company : c.company + " Pvt. Ltd."),
    company: c.company,
    industry: c.industry || "Enterprise SaaS",
    status: c.status,
    contact: c.contact,
    role: c.role || "",
    email: c.email,
    phone: c.phone || "",
    address: (pin ? parts.slice(0, -1) : parts).join(", "),
    city: c.billingCity || c.city.split(",")[0].trim(),
    pin: c.pinCode || pin,
    gstin: c.gstin || "",
    pan: c.panNumber || (c.gstin ? c.gstin.slice(2, 12) : ""),
    currency: c.currency || "INR (₹)",
    terms: (c.paymentTerms || "Net 30 Days").split(" • ")[0],
    reminders: c.autoPaymentReminders ?? true,
    notes: c.notes || "",
  };
}
function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      className={"block min-w-0 text-sm font-medium text-white/90 " + className}
    >
      {label}
      {children}
    </label>
  );
}
function Input({
  value,
  onChange,
  ...props
}: {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  maxLength?: number;
  inputMode?: "numeric" | "text" | "tel" | "email";
}) {
  return (
    <input
      {...props}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={input}
    />
  );
}
function Select({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={input + " appearance-none pr-9"}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute right-3 top-2.5 text-white/60">
        ⌄
      </span>
    </div>
  );
}

export function EditCustomerPage({
  customerId,
  workspace = "owner",
}: {
  customerId: string;
  workspace?: "owner" | "admin";
}) {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    router = useRouter(),
    base = "/" + encodeURIComponent(orgSlug) + "/" + workspace;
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
  const customer = customers.find(
    (c) => c.id === decodeURIComponent(customerId),
  );
  const [form, setForm] = useState<Form>(() =>
    makeForm(customer || initialCustomers[0]),
  );
  const [error, setError] = useState(""),
    [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    if (!customer) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setForm(makeForm(customer));
    });
    return () => {
      active = false;
    };
  }, [customer]);
  if (!customer && workspace === "admin")
    return (
      <div className="w-full min-w-0 px-4 py-5">
        <Link href={base + "/customers"} className="text-sm text-emerald-300">← Back to Customers</Link>
        <h1 className="mt-5 text-2xl font-semibold">Customer not found</h1>
      </div>
    );
  if (!customer)
    return (
      <OwnerWorkspacePage activePage="Customers" title="Customer not found">
        <Link href={base + "/customers"} className="text-sm text-emerald-300">
          ← Back to Customers
        </Link>
      </OwnerWorkspacePage>
    );
  const current = customer;
  const detail = base + "/customers/" + encodeURIComponent(current.id);
  const change = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((old) => ({ ...old, [key]: value }));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const gstin = form.gstin.trim().toUpperCase(),
      pan = form.pan.trim().toUpperCase();
    if (
      gstin &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(gstin)
    ) {
      setError("Enter a valid 15 character GSTIN.");
      return;
    }
    if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
      setError("Enter a valid 10 character PAN number.");
      return;
    }
    setError("");
    const oldOver =
        current.status === "Overdue" || current.status === "Pending",
      newOver = form.status === "Overdue" || form.status === "Pending";
    const updated: StoredCustomer = {
      ...current,
      legalName: form.legalName.trim(),
      company: form.company.trim(),
      industry: form.industry,
      status: form.status,
      contact: form.contact.trim(),
      role: form.role.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      billingAddress:
        form.address.trim() + (form.pin.trim() ? ", " + form.pin.trim() : ""),
      billingCity: form.city.trim(),
      city:
        form.city.trim() +
        ", " +
        (current.city.split(",")[1]?.trim() || "India"),
      pinCode: form.pin.trim(),
      gstin,
      panNumber: pan,
      currency: form.currency,
      paymentTerms: form.terms + " • NEFT",
      autoPaymentReminders: form.reminders,
      notes: form.notes.trim(),
    };
    if (!(await saveCustomers(customers.map((c) => (c.id === current.id ? updated : c))))) return;

    router.push(detail);
  }
  async function removeCustomer() {
    const over = current.status === "Overdue" || current.status === "Pending";
    if (!(await saveCustomers(customers.filter((c) => c.id !== current.id)))) return;

    router.push(base + "/customers");
  }
  const actions = (
    <>
      <button
        type="button"
        onClick={() => setConfirmDelete(true)}
        className="h-9 rounded-lg border border-[#b9534d] px-3 text-sm text-[#e47b73]"
      >
        Delete Customer
      </button>
      <Link
        data-workspace-button="secondary"
        href={detail}
        className="h-9 rounded-lg border border-white/15 bg-[#191a1b] px-3 py-2 text-sm"
      >
        Discard Changes
      </Link>
      <button
        data-workspace-button="primary"
        type="submit"
        form="edit-customer"
        className="h-9 rounded-lg bg-[#20b987] px-3 text-sm font-medium text-[#071b15]"
      >
        Save Changes
      </button>
    </>
  );
  const content = (
    <>
      <Link
        data-workspace-button="secondary"
        href={detail}
        className="mb-3 inline-flex rounded-lg border border-white/[0.15] bg-[#191a1b] px-3 py-2 text-sm"
      >
        ← Back to Customers
      </Link>
      <form
        id="edit-customer"
        onSubmit={submit}
        className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]"
      >
        <section className={panel + " p-4 sm:p-[18px]"}>
          <h2 className="mb-4 text-lg font-semibold">
            Company &amp; Contact Information
          </h2>
          <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <Field label="Company / Legal Name">
              <Input
                required
                value={form.legalName}
                onChange={(v) => change("legalName", v)}
              />
            </Field>
            <Field label="Display Name">
              <Input
                required
                value={form.company}
                onChange={(v) => change("company", v)}
              />
            </Field>
            <Field label="Industry / Segment">
              <Select
                value={form.industry}
                onChange={(v) => change("industry", v)}
              >
                <option>Enterprise SaaS</option>
                <option>Technology</option>
                <option>Retail</option>
                <option>Professional Services</option>
                <option>Other</option>
              </Select>
            </Field>
            <Field label="Account Status">
              <Select
                value={form.status}
                onChange={(v) => change("status", v as CustomerStatus)}
              >
                <option>Active</option>
                <option>Pending</option>
                <option>Overdue</option>
                <option>Inactive</option>
              </Select>
            </Field>
            <Field label="Primary Contact Name">
              <Input
                required
                value={form.contact}
                onChange={(v) => change("contact", v)}
              />
            </Field>
            <Field label="Designation">
              <Input value={form.role} onChange={(v) => change("role", v)} />
            </Field>
            <Field label="Work Email">
              <Input
                required
                type="email"
                value={form.email}
                onChange={(v) => change("email", v)}
              />
            </Field>
            <Field label="Phone Number">
              <Input
                type="tel"
                value={form.phone}
                onChange={(v) => change("phone", v)}
              />
            </Field>
            <Field label="Billing Address" className="sm:col-span-2">
              <Input
                value={form.address}
                onChange={(v) => change("address", v)}
              />
            </Field>
            <Field label="City &amp; State">
              <Input value={form.city} onChange={(v) => change("city", v)} />
            </Field>
            <Field label="PIN Code">
              <Input
                inputMode="numeric"
                maxLength={6}
                value={form.pin}
                onChange={(v) =>
                  change("pin", v.replace(/\D/g, "").slice(0, 6))
                }
              />
            </Field>
            <Field label="Internal Notes" className="sm:col-span-2">
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => change("notes", e.target.value)}
                className={input + " h-auto resize-y py-2"}
              />
            </Field>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {error}
            </p>
          )}
        </section>
        <div className="grid gap-4">
          <section className={panel + " p-4 sm:p-[18px]"}>
            <h2 className="mb-4 text-lg font-semibold">
              Tax &amp; Billing Preferences
            </h2>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              <Field label="GSTIN">
                <span className="relative block">
                  <Input
                    maxLength={15}
                    value={form.gstin}
                    onChange={(v) => change("gstin", v.toUpperCase())}
                  />
                  {form.gstin.length === 15 && (
                    <span className="absolute right-3 top-2.5 text-[#45cf92]">
                      ✓
                    </span>
                  )}
                </span>
              </Field>
              <Field label="PAN Number">
                <Input
                  maxLength={10}
                  value={form.pan}
                  onChange={(v) => change("pan", v.toUpperCase())}
                />
              </Field>
              <Field label="Default Currency">
                <Select
                  value={form.currency}
                  onChange={(v) => change("currency", v)}
                >
                  <option>INR (₹)</option>
                  <option>USD ($)</option>
                  <option>EUR (€)</option>
                  <option>GBP (£)</option>
                </Select>
              </Field>
              <Field label="Payment Terms">
                <Select value={form.terms} onChange={(v) => change("terms", v)}>
                  <option>Net 7 Days</option>
                  <option>Net 15 Days</option>
                  <option>Net 30 Days</option>
                  <option>Net 45 Days</option>
                  <option>Due on Receipt</option>
                </Select>
              </Field>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span>Auto Payment Reminders</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.reminders}
                onClick={() => change("reminders", !form.reminders)}
                className={
                  "relative h-6 w-11 rounded-full " +
                  (form.reminders ? "bg-[#20ad83]" : "bg-white/20")
                }
              >
                <span
                  className={
                    "absolute top-1 h-4 w-4 rounded-full bg-white " +
                    (form.reminders ? "left-6" : "left-1")
                  }
                />
              </button>
            </div>
          </section>
          <section className={panel + " p-4 sm:p-[18px]"}>
            <h2 className="mb-5 text-lg font-semibold">Account Summary</h2>
            <div className="grid grid-cols-2 gap-x-5 gap-y-4">
              <Summary
                label="Client Since"
                value={customer.clientSince || "—"}
              />
              <Summary
                label="Total Billed"
                value={money(customer.totalBilled)}
                strong
              />
              <Summary
                label="Outstanding"
                value={money(customer.outstanding)}
              />
              <Summary
                label="Active Invoices"
                value={customer.paidInvoices + " Paid"}
                green
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Link
                data-workspace-button="secondary"
                href={detail}
                className="rounded-lg border border-white/[0.15] px-3 py-2 text-sm"
              >
                Cancel
              </Link>
              <button
                data-workspace-button="primary"
                type="submit"
                className="rounded-lg bg-[#20b987] px-3 py-2 text-sm font-medium text-[#071b15]"
              >
                Save Changes
              </button>
            </div>
          </section>
        </div>
      </form>
      {confirmDelete && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#1b1d1f] p-5 shadow-2xl"
          >
            <h2 className="text-lg font-semibold">Delete customer?</h2>
            <p className="mt-2 text-sm text-white/65">
              Delete {customer.company} and its saved customer record?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                data-workspace-button="secondary"
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={removeCustomer}
                className="rounded-lg bg-[#a43c38] px-3 py-2 text-sm"
              >
                Delete Customer
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
  if (workspace === "admin") {
    return (
      <div className="w-full min-w-0 px-3 pb-6 pt-3 sm:px-4">
        <div className="mb-4 flex items-center gap-2 text-xs text-white/55">
          <Link href={base + "/dashboard"} className="hover:text-white">Dashboard</Link><span>/</span><Link href={base + "/customers"} className="hover:text-white">Customers</Link><span>/</span><span>{customer.company}</span><span>/</span><span className="text-white">Edit</span>
        </div>
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div><h1 className="text-2xl font-bold">Edit Customer <span className="ml-1 rounded-full bg-white/[0.12] px-2.5 py-1 text-sm font-normal text-white/65">{customer.company}</span></h1><p className="mt-1 text-sm text-white/65">Update company profile, GST tax registration, primary contact, and billing preferences.</p></div>
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
        {content}
      </div>
    );
  }
  return (
    <OwnerWorkspacePage
      activePage="Customers"
      title={
        <span className="flex flex-wrap items-center gap-2">
          Edit Customer{" "}
          <span className="rounded-full bg-white/[0.12] px-2.5 py-1 text-sm font-normal text-white/65">
            {customer.company}
          </span>
        </span>
      }
      description="Update company profile, GST tax registration, primary contact, and billing preferences."
      breadcrumbExtra={
        <>
          {customer.company}
          <span className="mx-2">/</span>Edit
        </>
      }
      actions={actions}
      contentClassName="min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[28px] lg:py-[10px]"
    >
      {content}
    </OwnerWorkspacePage>
  );
}
function Summary({
  label,
  value,
  strong = false,
  green = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
  green?: boolean;
}) {
  return (
    <div>
      <p className="text-sm text-white/60">{label}</p>
      <p
        className={
          "mt-1 text-xl font-bold " +
          (green ? "text-[#58c694]" : "") +
          (strong ? " sm:text-2xl" : "")
        }
      >
        {value}
      </p>
    </div>
  );
}
