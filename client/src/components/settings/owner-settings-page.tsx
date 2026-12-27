"use client";
import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { StatementImportSetup } from "./statement-import-setup";
import { useParams } from "next/navigation";
import { OwnerWorkspacePage } from "@/components/layouts/owner-workspace-navigation";
import { OwnerProfilePhoto } from "./owner-profile-photo";
import { useImageUpload } from "@/hooks/use-image-upload";
import { getAccount, getWorkspace, readWorkspaceStorage, saveWorkspaceStorage } from "@/lib/workspace-state";
type Settings = {
  company: string;
  email: string;
  gstin: string;
  currency: string;
  financialYear: string;
  paymentTerms: string;
  runwayThreshold: string;
  weeklyBriefing: boolean;
  emailAlerts: boolean;
  expenseAlerts: boolean;
  invoiceReminders: boolean;
  twoFactor: boolean;
  sessionTimeout: string;
  logo: string | null;
};
const keyPrefix = "founder-os-owner-settings:";
const logoTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const initial: Settings = {
  company: "TechNova Solutions Pvt. Ltd.",
  email: "founder@technova.in",
  gstin: "27AABCT1234F1Z5",
  currency: "INR (₹) - Indian Rupee",
  financialYear: "April – March",
  paymentTerms: "Net 15 Days",
  runwayThreshold: "6 Months",
  weeklyBriefing: true,
  emailAlerts: true,
  expenseAlerts: true,
  invoiceReminders: false,
  twoFactor: true,
  sessionTimeout: "30 minutes",
  logo: null,
};
const box =
  "rounded-xl border border-white/[0.12] bg-[linear-gradient(145deg,#1b1d1f,#151718)] p-4 sm:p-5";
const input =
  "h-10 w-full rounded-lg border border-white/[0.13] bg-[#17191a] px-3 text-sm outline-none transition focus:border-[#31c794]";
function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={onChange}
      className={
        "relative h-6 w-11 shrink-0 rounded-full transition " +
        (checked ? "bg-[#20ad83]" : "bg-white/20")
      }
    >
      <span
        className={
          "absolute top-1 h-4 w-4 rounded-full bg-white transition-all " +
          (checked ? "left-6" : "left-1")
        }
      />
    </button>
  );
}
function SelectControl({
  value,
  onChange,
  className = input,
  wrapperClassName = "relative w-full",
  children,
}: {
  value: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  className?: string;
  wrapperClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className={wrapperClassName}>
      <select
        value={value}
        onChange={onChange}
        className={`${className} appearance-none pr-10 text-white`}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 20 20"
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55"
        fill="none"
      >
        <path
          d="m5 7.5 5 5 5-5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
function Row({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.09] py-3 last:border-0">
      <div className="min-w-[200px] flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-xs text-white/55">{description}</p>
      </div>
      {children}
    </div>
  );
}
const tabs = [
  "General",
  "Billing & GST",
  "Notifications",
  "Integrations",
  "Security",
] as const;
type Tab = (typeof tabs)[number];

export default function OwnerSettingsPage({ standalone = false, readOnly = false }: { standalone?: boolean; readOnly?: boolean }) {
  const { orgSlug } = useParams<{ orgSlug: string }>(),
    storageKey = keyPrefix + orgSlug;
  const [tab, setTab] = useState<Tab>("General"),
    [settings, setSettings] = useState(initial),
    [saved, setSaved] = useState(false),
    [error, setError] = useState("");
  const { uploadImage: uploadLogo, isReading: isReadingLogo, cancelUpload: cancelLogoUpload } = useImageUpload((logo) => {
    update("logo", logo);
    setError("");
  }, setError, { label: "workspace logo", acceptedTypes: logoTypes });
  useEffect(() => {
    let alive = true;
    queueMicrotask(() => {
      if (!alive) return;
      try {
        const raw = readWorkspaceStorage(storageKey);
        setSettings({
          ...initial,
          company: getWorkspace()?.name ?? "",
          email: getAccount()?.user.email ?? "",
          gstin: "",
          twoFactor: false,
          ...(raw ? JSON.parse(raw) as Partial<Settings> : {}),
        });
      } catch {
        setError("Workspace settings could not be loaded.");
      }
    });
    return () => {
      alive = false;
    };
  }, [storageKey]);
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((s) => ({ ...s, [key]: value }));
    setSaved(false);
  }
  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (readOnly || isReadingLogo) return;
    if (!settings.company.trim() || !settings.email.trim()) {
      setError("Company name and business email are required.");
      return;
    }
    try {
      if (!(await saveWorkspaceStorage(storageKey, JSON.stringify(settings)))) return;
      setError("");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Settings could not be saved.");
    }
  }
  const actions = !readOnly && (
    <button
      type="submit"
      data-workspace-button="primary"
      form="workspace-settings"
      disabled={isReadingLogo}
      className="h-9 rounded-lg px-3"
    >
      {saved ? "Saved ✓" : "Save Changes"}
    </button>
  );
  return (
    <OwnerWorkspacePage
      showNavbar={!standalone}
      activePage="Settings"
      title="Settings"
      description="Configure workspace preferences, billing details, tax settings, and integrations."
      actions={actions}
      contentClassName="workspace-buttons min-w-0 flex-1 px-4 py-4 sm:px-6 lg:px-[16px] lg:py-[7px]"
    >
      {standalone && (
        <header className="my-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Settings</h1>
          {readOnly ? <p className="text-sm text-white/65">View only</p> : actions}
        </header>
      )}
      <form id="workspace-settings" onSubmit={save}>
        <div
          role="tablist"
          aria-label="Settings sections"
          className="mb-3 flex overflow-x-auto border-b border-white/[0.12]"
        >
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className="relative whitespace-nowrap px-4 py-3"
            >
              {t}
              {tab === t && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[#4bd09a]" />
              )}
            </button>
          ))}
        </div>
        {error && (
          <p
            role="alert"
            className="mb-3 rounded-md bg-red-950/50 px-3 py-2 text-sm text-red-200"
          >
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="mb-3 text-sm text-emerald-300">
            Workspace settings saved.
          </p>
        )}
        <fieldset disabled={readOnly} className="min-w-0">
        {tab === "General" && (
          <div className="grid items-start gap-3 lg:grid-cols-2">
            <section className={box}>
              <h2 className="mb-4 text-lg font-semibold">
                Organization Profile
              </h2>
              <div className="space-y-3">
                <label className="block text-sm">
                  Company Name
                  <input
                    value={settings.company}
                    onChange={(e) => update("company", e.target.value)}
                    className={input}
                  />
                </label>
                <label className="grid items-center gap-3 text-sm sm:grid-cols-[minmax(125px,.7fr)_minmax(0,1fr)]">
                  Business Email
                  <input
                    type="email"
                    value={settings.email}
                    onChange={(e) => update("email", e.target.value)}
                    className={input}
                  />
                </label>
                <label className="grid items-center gap-3 text-sm sm:grid-cols-[minmax(125px,.7fr)_minmax(0,1fr)]">
                  GSTIN
                  <input
                    value={settings.gstin}
                    onChange={(e) =>
                      update("gstin", e.target.value.toUpperCase())
                    }
                    className={input}
                  />
                </label>
                <label className="grid items-center gap-3 text-sm sm:grid-cols-[minmax(125px,.7fr)_minmax(0,1fr)]">
                  Currency
                  <SelectControl
                    value={settings.currency}
                    onChange={(e) => update("currency", e.target.value)}
                  >
                    <option>INR (₹) - Indian Rupee</option>
                    <option>USD ($) - US Dollar</option>
                    <option>EUR (€) - Euro</option>
                    <option>GBP (£) - British Pound</option>
                  </SelectControl>
                </label>
                <label className="grid items-center gap-3 text-sm sm:grid-cols-[minmax(125px,.7fr)_minmax(0,1fr)]">
                  Financial Year
                  <SelectControl
                    value={settings.financialYear}
                    onChange={(e) => update("financialYear", e.target.value)}
                  >
                    <option>April – March</option>
                    <option>January – December</option>
                    <option>July – June</option>
                  </SelectControl>
                </label>
                <div className="pt-1">
                  <p className="text-sm">Logo Upload</p>
                  <label className="mt-2 grid h-32 w-32 cursor-pointer place-items-center rounded-full border border-dashed border-white/25 bg-white/[0.02] hover:border-emerald-400">
                    {settings.logo ? (
                      <span
                        role="img"
                        aria-label="Workspace logo"
                        className="h-full w-full rounded-full bg-cover bg-center"
                        style={{ backgroundImage: `url(${settings.logo})` }}
                      />
                    ) : (
                      <span>
                        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/10 text-lg">
                          TN
                        </span>
                        <span className="mt-1 block text-sm font-medium text-white">
                          Change Logo
                        </span>
                      </span>
                    )}
                    <input
                      type="file"
                      accept={logoTypes.join(",")}
                      onChange={uploadLogo}
                      className="sr-only"
                    />
                  </label>
                  {settings.logo && (
                    <button
                      type="button"
                      onClick={() => {
                        cancelLogoUpload();
                        update("logo", null);
                      }}
                      className="mt-2 text-xs"
                    >
                      Remove logo
                    </button>
                  )}
                </div>
              </div>
            </section>
            <div className="grid gap-3">
              <OwnerProfilePhoto />
              <section className={box}>
                <h2 className="mb-2 text-lg font-semibold">
                  Financial &amp; Runway Preferences
                </h2>
                <Row
                  title="Default Payment Terms"
                  description="Default payment terms for new invoices."
                >
                  <SelectControl
                    value={settings.paymentTerms}
                    onChange={(e) => update("paymentTerms", e.target.value)}
                    className="h-10 min-w-48 rounded-lg border border-white/10 bg-[#202223] px-3 text-sm"
                    wrapperClassName="relative inline-flex shrink-0"
                  >
                    <option>Due on Receipt</option>
                    <option>Net 7 Days</option>
                    <option>Net 15 Days</option>
                    <option>Net 30 Days</option>
                    <option>Net 45 Days</option>
                  </SelectControl>
                </Row>
                <Row
                  title="Low Runway Alert Threshold"
                  description="Alert when estimated runway falls below this threshold."
                >
                  <SelectControl
                    value={settings.runwayThreshold}
                    onChange={(e) => update("runwayThreshold", e.target.value)}
                    className="h-10 min-w-48 rounded-lg border border-white/10 bg-[#202223] px-3 text-sm"
                    wrapperClassName="relative inline-flex shrink-0"
                  >
                    <option>3 Months</option>
                    <option>6 Months</option>
                    <option>9 Months</option>
                    <option>12 Months</option>
                  </SelectControl>
                </Row>
                <Row
                  title="Automated Weekly Founder Briefing"
                  description="Receive a weekly summary of important workspace activity."
                >
                  <Switch
                    label="Weekly founder briefing"
                    checked={settings.weeklyBriefing}
                    onChange={() =>
                      update("weeklyBriefing", !settings.weeklyBriefing)
                    }
                  />
                </Row>
              </section>
              <section className={box}>
                <h2 className="mb-3 text-lg font-semibold">
                  Connected Integrations
                </h2>
                <StatementImportSetup orgSlug={orgSlug} />
              </section>
            </div>
          </div>
        )}
        {tab === "Billing & GST" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <section className={box}>
              <h2 className="mb-4 text-lg font-semibold">
                Billing &amp; GST Details
              </h2>
              <label className="mb-3 block text-sm">
                Registered Company Name
                <input
                  value={settings.company}
                  onChange={(e) => update("company", e.target.value)}
                  className={input}
                />
              </label>
              <label className="block text-sm">
                GSTIN
                <input
                  value={settings.gstin}
                  onChange={(e) =>
                    update("gstin", e.target.value.toUpperCase())
                  }
                  className={input}
                />
              </label>
            </section>
            <section className={box}>
              <h2 className="mb-4 text-lg font-semibold">Invoice Defaults</h2>
              <label className="block text-sm">
                Payment Terms
                <SelectControl
                  value={settings.paymentTerms}
                  onChange={(e) => update("paymentTerms", e.target.value)}
                >
                  <option>Due on Receipt</option>
                  <option>Net 7 Days</option>
                  <option>Net 15 Days</option>
                  <option>Net 30 Days</option>
                  <option>Net 45 Days</option>
                </SelectControl>
              </label>
            </section>
          </div>
        )}
        {tab === "Notifications" && (
          <section className={box}>
            <h2 className="mb-3 text-lg font-semibold">
              Notification Preferences
            </h2>
            <Row
              title="Email notifications"
              description="Receive workspace and account updates by email."
            >
              <Switch
                label="Email notifications"
                checked={settings.emailAlerts}
                onChange={() => update("emailAlerts", !settings.emailAlerts)}
              />
            </Row>
            <Row
              title="Expense approval alerts"
              description="Get notified about expenses that need review."
            >
              <Switch
                label="Expense approval alerts"
                checked={settings.expenseAlerts}
                onChange={() =>
                  update("expenseAlerts", !settings.expenseAlerts)
                }
              />
            </Row>
            <Row
              title="Invoice reminders"
              description="Send automatic reminders for due and overdue invoices."
            >
              <Switch
                label="Invoice reminders"
                checked={settings.invoiceReminders}
                onChange={() =>
                  update("invoiceReminders", !settings.invoiceReminders)
                }
              />
            </Row>
            <Row
              title="Weekly Founder Briefing"
              description="Receive your weekly workspace summary."
            >
              <Switch
                label="Weekly founder briefing"
                checked={settings.weeklyBriefing}
                onChange={() =>
                  update("weeklyBriefing", !settings.weeklyBriefing)
                }
              />
            </Row>
          </section>
        )}
        {tab === "Integrations" && (
          <section className={box}>
            <h2 className="mb-3 text-lg font-semibold">
              Connected Integrations
            </h2>
            <StatementImportSetup orgSlug={orgSlug} />
          </section>
        )}
        {tab === "Security" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <section className={box}>
              <h2 className="mb-3 text-lg font-semibold">
                Security &amp; Access
              </h2>
              <Row
                title="Two-factor authentication"
                description="Require a second verification step for owner accounts."
              >
                <Switch
                  label="Two-factor authentication"
                  checked={settings.twoFactor}
                  onChange={() => update("twoFactor", !settings.twoFactor)}
                />
              </Row>
              <Row
                title="Session timeout"
                description="Automatically sign out after inactivity."
              >
                <SelectControl
                  value={settings.sessionTimeout}
                  onChange={(e) => update("sessionTimeout", e.target.value)}
                  className="h-10 rounded-lg border border-white/10 bg-[#202223] px-3 text-sm"
                  wrapperClassName="relative inline-flex shrink-0"
                >
                  <option>15 minutes</option>
                  <option>30 minutes</option>
                  <option>1 hour</option>
                  <option>4 hours</option>
                </SelectControl>
              </Row>
            </section>
            <section className={box}>
              <h2 className="mb-3 text-lg font-semibold">Connected Sessions</h2>
              <p className="text-sm text-white/65">
                This browser · Current session
              </p>
              <p className="mt-1 text-xs text-emerald-300">Active now</p>
            </section>
          </div>
        )}
        </fieldset>
      </form>
    </OwnerWorkspacePage>
  );
}
